import { describe, expect, it } from 'vitest';
import {
	buildPageJumpUri,
	buildPdfAnnotationSync,
	FREE_MAX_HIGHLIGHTS,
	parseColorMapSetting,
	parsePdfAnnotationsInput,
	planIncrementalAnnotationMerge,
	resolveCalloutType,
	stableHighlightHash,
	type PdfSourceDocument,
} from '../src/engine';

const SAMPLE_JSON = JSON.stringify([
	{
		page: 12,
		color: 'green',
		quote: 'Page jump links cut literature review lookup time.',
		comment: 'Verify with Bases bibliography table.',
	},
	{
		page: 4,
		color: 'yellow',
		quote: 'Local-first tools store annotations as readable Markdown.',
	},
	{
		page: 4,
		color: 'yellow',
		quote: 'Local-first tools store annotations as readable Markdown.',
	},
]);

const SAMPLE_LINES = `
[p. 9] (red) "Avoid cloud lock-in for research highlights." // Important warning
[p. 3] (blue) "Callout blocks organize quotes by color."
`;

describe('Vault PDF Annotator Sync engine', () => {
	it('computes deterministic stable highlight hashes', () => {
		const h1 = stableHighlightHash('Papers/A.pdf', 4, 'Hello   world');
		const h2 = stableHighlightHash('papers/a.pdf', 4, 'Hello world');
		const h3 = stableHighlightHash('Papers/A.pdf', 5, 'Hello world');
		expect(h1).toBe(h2);
		expect(h1).not.toBe(h3);
		expect(h1.length).toBe(8);
	});

	it('builds both wikilink page anchors and obsidian://open URIs', () => {
		const jump = buildPageJumpUri('Papers/Smith 2026.pdf', 14, 'Research Vault');
		expect(jump.wikilink).toBe('[[Papers/Smith 2026.pdf#page=14|p. 14]]');
		expect(jump.uri).toBe(
			'obsidian://open?vault=Research%20Vault&file=Papers%2FSmith%202026.pdf#page=14',
		);
	});

	it('clamps invalid page numbers to page 1', () => {
		const jump = buildPageJumpUri('/Papers/Test.pdf', 0);
		expect(jump.wikilink).toBe('[[Papers/Test.pdf#page=1|p. 1]]');
		expect(jump.uri).toBe('obsidian://open?file=Papers%2FTest.pdf#page=1');
	});

	it('parses JSON annotations, deduplicates identical quotes, and sorts by page', () => {
		const records = parsePdfAnnotationsInput(SAMPLE_JSON, 'Papers/Smith2026.pdf');
		expect(records.length).toBe(2);
		expect(records[0]?.page).toBe(4);
		expect(records[1]?.page).toBe(12);
		expect(records[1]?.comment).toBe('Verify with Bases bibliography table.');
	});

	it('parses wrapped object JSON with an annotations array', () => {
		const wrapped = JSON.stringify({
			annotations: [{ pageNumber: 7, selectedText: 'Wrapped highlight', highlightColor: 'red' }],
		});
		const records = parsePdfAnnotationsInput(wrapped, 'Papers/Wrap.pdf');
		expect(records.length).toBe(1);
		expect(records[0]?.page).toBe(7);
		expect(records[0]?.color).toBe('red');
	});

	it('parses plain-text [p. N] (color) "quote" // comment lines', () => {
		const records = parsePdfAnnotationsInput(SAMPLE_LINES, 'Papers/Lines.pdf');
		expect(records.length).toBe(2);
		expect(records[0]?.page).toBe(3);
		expect(records[0]?.color).toBe('blue');
		expect(records[1]?.page).toBe(9);
		expect(records[1]?.comment).toBe('Important warning');
	});

	it('returns empty array on empty or invalid input', () => {
		expect(parsePdfAnnotationsInput('', 'Papers/Empty.pdf')).toEqual([]);
		expect(parsePdfAnnotationsInput('random non matching text', 'Papers/Bad.pdf')).toEqual([]);
	});

	it('parses custom color=callout CSV settings safely', () => {
		const map = parseColorMapSetting('blue=info, purple=abstract, bad=not valid!, =empty');
		expect(map).toEqual({ blue: 'info', purple: 'abstract' });
	});

	it('maps default colors in Free mode and unlocks custom colors in Pro mode', () => {
		expect(resolveCalloutType('yellow', undefined, false)).toBe('quote');
		expect(resolveCalloutType('red', undefined, false)).toBe('warning');
		expect(resolveCalloutType('green', undefined, false)).toBe('tip');
		expect(resolveCalloutType('blue', { blue: 'info' }, false)).toBe('quote');
		expect(resolveCalloutType('blue', { blue: 'info' }, true)).toBe('info');
		expect(resolveCalloutType('purple', undefined, true)).toBe('abstract');
	});

	it('builds structured Markdown callout note with YAML frontmatter for Bases', () => {
		const report = buildPdfAnnotationSync({
			documents: [
				{
					pdfPath: 'Papers/Smith2026.pdf',
					title: 'Local-First Knowledge Graphs',
					author: 'Jane Smith',
					year: '2026',
					rawAnnotations: SAMPLE_JSON,
				},
			],
			vaultName: 'Research',
			syncedAt: '2026-12-02',
			isPro: false,
		});
		expect(report.syncedDocuments).toBe(1);
		expect(report.syncedHighlights).toBe(2);
		const md = report.notes[0]?.markdownContent ?? '';
		expect(md).toContain('type: pdf-annotations');
		expect(md).toContain('author: "Jane Smith"');
		expect(md).toContain('highlight_count: 2');
		expect(md).toContain('> [!quote] Page 4 (yellow)');
		expect(md).toContain('> [!tip] Page 12 (green)');
		expect(md).toContain('obsidian://open?vault=Research&file=Papers%2FSmith2026.pdf#page=12');
	});

	it('omits obsidian://open URIs when includeUriLinks is false', () => {
		const report = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/Smith2026.pdf', rawAnnotations: SAMPLE_JSON }],
			includeUriLinks: false,
		});
		const md = report.notes[0]?.markdownContent ?? '';
		expect(md).toContain('[[Papers/Smith2026.pdf#page=4|p. 4]]');
		expect(md).not.toContain('obsidian://open');
	});

	it('locks multi-PDF batch sync in Free mode and caps to 1 PDF', () => {
		const docs: PdfSourceDocument[] = [
			{ pdfPath: 'Papers/One.pdf', author: 'Alice', year: '2025', rawAnnotations: SAMPLE_JSON },
			{ pdfPath: 'Papers/Two.pdf', author: 'Bob', year: '2026', rawAnnotations: SAMPLE_LINES },
		];
		const freeReport = buildPdfAnnotationSync({ documents: docs, isPro: false });
		expect(freeReport.totalDocuments).toBe(2);
		expect(freeReport.syncedDocuments).toBe(1);
		expect(freeReport.truncatedByFreeLimit).toBe(true);
		expect(freeReport.lockedFeatures).toContain('batch-folder-sync');

		const proReport = buildPdfAnnotationSync({ documents: docs, isPro: true });
		expect(proReport.syncedDocuments).toBe(2);
		expect(proReport.truncatedByFreeLimit).toBe(false);
		expect(proReport.lockedFeatures).toEqual([]);
	});

	it('flags custom-color-callouts as locked when Free user passes customColorCallouts', () => {
		const report = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/One.pdf', rawAnnotations: SAMPLE_LINES }],
			customColorCallouts: { blue: 'info' },
			isPro: false,
		});
		expect(report.lockedFeatures).toContain('custom-color-callouts');
	});

	it('enforces the Free 150-highlight cap on a large PDF', () => {
		const many = Array.from({ length: FREE_MAX_HIGHLIGHTS + 20 }, (_, i) => ({
			page: i + 1,
			color: 'yellow',
			quote: `Highlight number ${i + 1}`,
		}));
		const freeReport = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/Big.pdf', rawAnnotations: JSON.stringify(many) }],
			isPro: false,
		});
		expect(freeReport.syncedHighlights).toBe(FREE_MAX_HIGHLIGHTS);
		expect(freeReport.truncatedByFreeLimit).toBe(true);

		const proReport = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/Big.pdf', rawAnnotations: JSON.stringify(many) }],
			isPro: true,
		});
		expect(proReport.syncedHighlights).toBe(FREE_MAX_HIGHLIGHTS + 20);
		expect(proReport.truncatedByFreeLimit).toBe(false);
	});

	it('generates Obsidian Bases bibliography YAML and Markdown table', () => {
		const report = buildPdfAnnotationSync({
			documents: [
				{ pdfPath: 'Papers/Smith2026.pdf', title: 'Local Graphs', author: 'Jane Smith', year: '2026', rawAnnotations: SAMPLE_JSON },
			],
			isPro: true,
		});
		expect(report.basesBibliographyYaml).toContain('type == "pdf-annotations"');
		expect(report.basesBibliographyYaml).toContain('PDF Bibliography');
		expect(report.bibliographyMarkdown).toContain('| Local Graphs | Jane Smith | 2026 | 2 | 2 | [[Papers/Smith2026.pdf]] |');
	});

	it('generates valid BibTeX and RFC-4180 CSV exports with proper escaping', () => {
		const report = buildPdfAnnotationSync({
			documents: [
				{
					pdfPath: 'Papers/Quote,Paper.pdf',
					title: 'Graphs, "Local" Edition',
					author: 'Jane Smith',
					year: '2026',
					rawAnnotations: SAMPLE_JSON,
				},
			],
			isPro: true,
		});
		expect(report.bibtexContent).toContain('@article{smith2026graphs,');
		expect(report.bibtexContent).toContain('author = {Jane Smith}');
		expect(report.csvContent).toContain('"Graphs, ""Local"" Edition"');
		expect(report.csvContent).toContain('"Papers/Quote,Paper.pdf"');
	});

	it('derives title from PDF filename when explicit title is omitted', () => {
		const report = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/Attention-Is-All.pdf', rawAnnotations: SAMPLE_JSON }],
		});
		expect(report.notes[0]?.noteTitle).toBe('Attention-Is-All');
		expect(report.notes[0]?.noteFilename).toBe('Attention-Is-All - Annotations.md');
	});

	it('performs incremental merge without duplicating existing highlights or altering user prose', () => {
		const initial = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/Smith2026.pdf', rawAnnotations: SAMPLE_JSON }],
			vaultName: 'Research',
		});
		const existingWithUserNotes = `${initial.notes[0]?.markdownContent ?? ''}\n## My Synthesis\nKeep my handwritten summary.\n`;
		const extra = parsePdfAnnotationsInput(
			JSON.stringify([
				{ page: 4, color: 'yellow', quote: 'Local-first tools store annotations as readable Markdown.' },
				{ page: 18, color: 'red', quote: 'Brand new highlight from second reading pass.' },
			]),
			'Papers/Smith2026.pdf',
		);

		const plan = planIncrementalAnnotationMerge(
			existingWithUserNotes,
			extra,
			'Papers/Smith2026.pdf',
			'Research',
		);
		expect(plan.addedCount).toBe(1);
		expect(plan.skippedDuplicateCount).toBe(1);
		expect(plan.mergedContent).toContain('Keep my handwritten summary.');
		expect(plan.mergedContent).toContain('Brand new highlight from second reading pass.');
	});

	it('returns unchanged content when all incoming highlights are already present', () => {
		const initial = buildPdfAnnotationSync({
			documents: [{ pdfPath: 'Papers/Smith2026.pdf', rawAnnotations: SAMPLE_JSON }],
		});
		const existing = initial.notes[0]?.markdownContent ?? '';
		const plan = planIncrementalAnnotationMerge(
			existing,
			initial.notes[0]?.highlights ?? [],
			'Papers/Smith2026.pdf',
		);
		expect(plan.addedCount).toBe(0);
		expect(plan.skippedDuplicateCount).toBe(2);
		expect(plan.mergedContent).toBe(existing);
	});

	it('handles empty document list cleanly', () => {
		const report = buildPdfAnnotationSync({ documents: [] });
		expect(report.syncedDocuments).toBe(0);
		expect(report.syncedHighlights).toBe(0);
		expect(report.bibliographyRows).toEqual([]);
	});
});
