import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildPdfAnnotationSync, type PdfSourceDocument } from './engine';
import { PRO_FEATURES } from './pro-features';
import { PRO_UI, SPONSORS } from './pro';

const SAMPLE_DOCS: PdfSourceDocument[] = [
	{
		pdfPath: 'Papers/Smith2026-LocalFirst.pdf',
		title: 'Local-First Knowledge Graphs',
		author: 'Jane Smith',
		year: '2026',
		rawAnnotations: JSON.stringify([
			{ page: 4, color: 'yellow', quote: 'Local-first tools keep user data readable as plain text.' },
			{ page: 12, color: 'blue', quote: 'Incremental merges prevent annotation drift.', comment: 'Key design rule' },
		]),
	},
	{
		pdfPath: 'Papers/Patel2025-Retrieval.pdf',
		title: 'Structured Citation Retrieval',
		author: 'Arjun Patel',
		year: '2025',
		rawAnnotations: JSON.stringify([
			{ page: 7, color: 'purple', quote: 'Page jump links cut literature review latency in half.' },
		]),
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'batch-folder-sync': (el) => {
		const report = buildPdfAnnotationSync({ documents: SAMPLE_DOCS, isPro: true });
		demoText(
			el,
			'Sync up to 500 PDFs and 5,000 highlights in one pass.',
			`Synced ${report.syncedDocuments} PDFs (${report.syncedHighlights} highlights).`,
		);
	},
	'custom-color-callouts': (el) => {
		const report = buildPdfAnnotationSync({
			documents: SAMPLE_DOCS,
			customColorCallouts: { blue: 'info', purple: 'abstract' },
			isPro: true,
		});
		demoText(el, 'Route highlight colors into custom callout blocks.', report.notes[0]?.markdownContent ?? '');
	},
	'bases-bibliography-sync': (el) => {
		const report = buildPdfAnnotationSync({ documents: SAMPLE_DOCS, isPro: true });
		demoText(el, 'Generated Bases .base bibliography view.', report.basesBibliographyYaml);
	},
	'bibtex-csv-export': (el) => {
		const report = buildPdfAnnotationSync({ documents: SAMPLE_DOCS, isPro: true });
		demoText(el, 'BibTeX entries ready for vault write-back.', report.bibtexContent);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
