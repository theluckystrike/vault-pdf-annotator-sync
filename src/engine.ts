export const FREE_MAX_FILES = 1;
export const PRO_MAX_FILES = 500;
export const FREE_MAX_HIGHLIGHTS = 150;
export const PRO_MAX_HIGHLIGHTS = 5000;

export const DEFAULT_COLOR_CALLOUTS: Record<string, string> = {
	yellow: 'quote',
	red: 'warning',
	green: 'tip',
};

export const PRO_EXTENDED_COLOR_CALLOUTS: Record<string, string> = {
	yellow: 'quote',
	red: 'warning',
	green: 'tip',
	blue: 'info',
	purple: 'abstract',
	orange: 'important',
};

export interface PdfHighlightRecord {
	id: string;
	page: number;
	color: string;
	quote: string;
	comment: string;
	author: string;
	createdAt: string;
}

export interface PdfSourceDocument {
	pdfPath: string;
	title?: string;
	author?: string;
	year?: string;
	tags?: string[];
	rawAnnotations?: string;
	highlights?: PdfHighlightRecord[];
}

export interface PdfSyncInput {
	documents: PdfSourceDocument[];
	vaultName?: string;
	syncedAt?: string;
	customColorCallouts?: Record<string, string>;
	includeUriLinks?: boolean;
	isPro?: boolean;
}

export interface PdfSyncedNote {
	pdfPath: string;
	noteTitle: string;
	noteFilename: string;
	author: string;
	year: string;
	highlightCount: number;
	pagesCovered: number[];
	tags: string[];
	markdownContent: string;
	highlights: PdfHighlightRecord[];
}

export interface PdfBibliographyRow {
	citeKey: string;
	title: string;
	author: string;
	year: string;
	pdfPath: string;
	noteFilename: string;
	highlightCount: number;
	pagesCoveredCount: number;
	syncedAt: string;
}

export interface PdfSyncReport {
	totalDocuments: number;
	syncedDocuments: number;
	totalHighlights: number;
	syncedHighlights: number;
	truncatedByFreeLimit: boolean;
	lockedFeatures: string[];
	notes: PdfSyncedNote[];
	bibliographyRows: PdfBibliographyRow[];
	basesBibliographyYaml: string;
	bibliographyMarkdown: string;
	bibtexContent: string;
	csvContent: string;
}

export interface IncrementalMergePlan {
	addedCount: number;
	skippedDuplicateCount: number;
	mergedContent: string;
}

export function stableHighlightHash(pdfPath: string, page: number, quote: string): string {
	const input = `${pdfPath.trim().toLowerCase()}|${page}|${quote.trim().replace(/\s+/g, ' ')}`;
	let hash = 2166136261;
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0).toString(16).padStart(8, '0');
}

export function buildPageJumpUri(
	pdfPath: string,
	page: number,
	vaultName = '',
): { wikilink: string; uri: string } {
	const cleanPath = pdfPath.trim().replace(/^\/+/, '');
	const safePage = Math.max(1, Math.floor(Number.isFinite(page) ? page : 1));
	const wikilink = `[[${cleanPath}#page=${safePage}|p. ${safePage}]]`;
	const params: string[] = [];
	if (vaultName.trim()) {
		params.push(`vault=${encodeURIComponent(vaultName.trim())}`);
	}
	params.push(`file=${encodeURIComponent(cleanPath)}`);
	const uri = `obsidian://open?${params.join('&')}#page=${safePage}`;
	return { wikilink, uri };
}

export function parseColorMapSetting(csv: string): Record<string, string> {
	const map: Record<string, string> = {};
	for (const part of csv.split(',')) {
		const [k, v] = part.split('=').map((s) => s.trim().toLowerCase());
		if (k && v && /^[a-z0-9_-]+$/.test(v)) {
			map[k] = v;
		}
	}
	return map;
}

export function resolveCalloutType(
	color: string,
	customMap: Record<string, string> | undefined,
	isPro: boolean,
): string {
	const key = color.trim().toLowerCase() || 'yellow';
	if (isPro) {
		if (customMap && customMap[key]) return customMap[key];
		if (PRO_EXTENDED_COLOR_CALLOUTS[key]) return PRO_EXTENDED_COLOR_CALLOUTS[key];
	}
	return DEFAULT_COLOR_CALLOUTS[key] ?? 'quote';
}

export function parsePdfAnnotationsInput(raw: string, pdfPath: string): PdfHighlightRecord[] {
	if (!raw || !raw.trim()) return [];
	const trimmed = raw.trim();
	const results: PdfHighlightRecord[] = [];
	const seen = new Set<string>();

	const pushRec = (
		pageRaw: unknown,
		quoteRaw: unknown,
		commentRaw: unknown,
		colorRaw: unknown,
		authorRaw: unknown,
		createdRaw: unknown,
	): void => {
		const quote = typeof quoteRaw === 'string' ? quoteRaw.trim() : '';
		const comment = typeof commentRaw === 'string' ? commentRaw.trim() : '';
		if (!quote && !comment) return;
		const pageNum = Number(pageRaw);
		const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
		const color =
			typeof colorRaw === 'string' && colorRaw.trim() ? colorRaw.trim().toLowerCase() : 'yellow';
		const id = stableHighlightHash(pdfPath, page, quote || comment);
		if (seen.has(id)) return;
		seen.add(id);
		results.push({
			id,
			page,
			color,
			quote,
			comment,
			author: typeof authorRaw === 'string' ? authorRaw.trim() : '',
			createdAt: typeof createdRaw === 'string' ? createdRaw.trim() : '',
		});
	};

	if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
		try {
			const parsed: unknown = JSON.parse(trimmed);
			const arr = Array.isArray(parsed)
				? parsed
				: typeof parsed === 'object' &&
					  parsed !== null &&
					  Array.isArray((parsed as { annotations?: unknown[] }).annotations)
					? (parsed as { annotations: unknown[] }).annotations
					: [];
			for (const entry of arr) {
				if (typeof entry !== 'object' || entry === null) continue;
				const rec = entry as Record<string, unknown>;
				pushRec(
					rec.page ?? rec.pageNumber ?? 1,
					rec.quote ?? rec.text ?? rec.selectedText ?? '',
					rec.comment ?? rec.note ?? rec.body ?? '',
					rec.color ?? rec.highlightColor ?? 'yellow',
					rec.author ?? '',
					rec.createdAt ?? rec.date ?? '',
				);
			}
		} catch {
			// Fall back to line parser below
		}
	}

	if (results.length === 0) {
		const lineRe =
			/^\[p\.?\s*(\d+)\]\s*(?:\(([a-zA-Z]+)\))?\s*"([^"]*)"(?:\s*\/\/\s*(.*))?$/;
		for (const line of trimmed.split(/\r?\n/)) {
			const clean = line.trim();
			if (!clean) continue;
			const m = lineRe.exec(clean);
			if (m) {
				pushRec(Number(m[1]), m[3] ?? '', m[4] ?? '', m[2] ?? 'yellow', '', '');
			}
		}
	}

	results.sort((a, b) => a.page - b.page || a.id.localeCompare(b.id));
	return results;
}

function basenameWithoutExt(path: string): string {
	const file = path.split('/').pop() ?? path;
	return file.replace(/\.pdf$/i, '').trim() || 'Untitled-PDF';
}

function sanitizeFilename(name: string): string {
	return name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'PDF-Notes';
}

function makeCiteKey(author: string, year: string, title: string): string {
	const firstAuthor = (author.split(',')[0] ?? author).trim().split(/\s+/).pop() ?? 'anon';
	const cleanAuthor = firstAuthor.toLowerCase().replace(/[^a-z0-9]/g, '') || 'anon';
	const cleanYear = year.replace(/[^0-9]/g, '').slice(0, 4) || 'nd';
	const firstWord = title.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/)[0] ?? 'ref';
	return `${cleanAuthor}${cleanYear}${firstWord}`;
}

function csvEscape(val: string | number): string {
	const s = String(val);
	if (/[",\n\r]/.test(s)) {
		return `"${s.replace(/"/g, '""')}"`;
	}
	return s;
}

function renderHighlightCallout(
	hl: PdfHighlightRecord,
	pdfPath: string,
	vaultName: string,
	includeUriLinks: boolean,
	customColorCallouts: Record<string, string> | undefined,
	isPro: boolean,
): string {
	const callout = resolveCalloutType(hl.color, customColorCallouts, isPro);
	const jump = buildPageJumpUri(pdfPath, hl.page, vaultName);
	const linkText = includeUriLinks
		? `${jump.wikilink} ([open](${jump.uri}))`
		: jump.wikilink;
	const lines: string[] = [
		`<!-- pdf-hl:${hl.id} -->`,
		`> [!${callout}] Page ${hl.page} (${hl.color}) ${linkText}`,
	];
	if (hl.quote) {
		for (const qLine of hl.quote.split(/\r?\n/)) {
			lines.push(`> ${qLine}`);
		}
	}
	if (hl.comment) {
		lines.push(`>`, `> Note: ${hl.comment}`);
	}
	return lines.join('\n');
}

function renderNoteMarkdown(
	title: string,
	author: string,
	year: string,
	pdfPath: string,
	syncedAt: string,
	tags: string[],
	highlights: PdfHighlightRecord[],
	vaultName: string,
	includeUriLinks: boolean,
	customColorCallouts: Record<string, string> | undefined,
	isPro: boolean,
): string {
	const pages = [...new Set(highlights.map((h) => h.page))].sort((a, b) => a - b);
	const yamlTags = tags.length > 0 ? tags.map((t) => `"${t.replace(/"/g, '')}"`).join(', ') : '"pdf-annotations"';
	const frontmatter = [
		'---',
		'type: pdf-annotations',
		`title: "${title.replace(/"/g, '\\"')}"`,
		`author: "${author.replace(/"/g, '\\"')}"`,
		`year: "${year.replace(/"/g, '\\"')}"`,
		`pdf_path: "${pdfPath.replace(/"/g, '\\"')}"`,
		`highlight_count: ${highlights.length}`,
		`pages_covered: ${pages.length}`,
		`synced_at: "${syncedAt}"`,
		`tags: [${yamlTags}]`,
		'---',
	].join('\n');

	const body = highlights
		.map((hl) =>
			renderHighlightCallout(hl, pdfPath, vaultName, includeUriLinks, customColorCallouts, isPro),
		)
		.join('\n\n');

	return `${frontmatter}\n\n# ${title}\n\nSource PDF: [[${pdfPath}]]\n\n## Highlights\n\n${body}\n`;
}

export function buildPdfAnnotationSync(input: PdfSyncInput): PdfSyncReport {
	const isPro = Boolean(input.isPro);
	const vaultName = (input.vaultName ?? '').trim();
	const syncedAt = (input.syncedAt ?? '2026-12-02').trim();
	const includeUriLinks = input.includeUriLinks !== false;
	const customMap = input.customColorCallouts;
	const lockedFeatures: string[] = [];

	const totalDocuments = input.documents.length;
	const fileCap = isPro ? PRO_MAX_FILES : FREE_MAX_FILES;
	const highlightCap = isPro ? PRO_MAX_HIGHLIGHTS : FREE_MAX_HIGHLIGHTS;

	if (!isPro && totalDocuments > FREE_MAX_FILES) {
		lockedFeatures.push('batch-folder-sync');
	}
	if (!isPro && customMap && Object.keys(customMap).length > 0) {
		lockedFeatures.push('custom-color-callouts');
	}

	let totalHighlights = 0;
	const parsedDocs = input.documents.map((doc) => {
		const highlights =
			doc.highlights && doc.highlights.length > 0
				? [...doc.highlights].sort((a, b) => a.page - b.page || a.id.localeCompare(b.id))
				: parsePdfAnnotationsInput(doc.rawAnnotations ?? '', doc.pdfPath);
		totalHighlights += highlights.length;
		return { doc, highlights };
	});

	if (!isPro && totalHighlights > FREE_MAX_HIGHLIGHTS && !lockedFeatures.includes('batch-folder-sync')) {
		lockedFeatures.push('batch-folder-sync');
	}

	const truncatedByFreeLimit =
		!isPro && (totalDocuments > FREE_MAX_FILES || totalHighlights > FREE_MAX_HIGHLIGHTS);

	let remainingHighlights = highlightCap;
	const notes: PdfSyncedNote[] = [];
	const bibliographyRows: PdfBibliographyRow[] = [];

	for (const { doc, highlights } of parsedDocs.slice(0, fileCap)) {
		const kept = highlights.slice(0, Math.max(0, remainingHighlights));
		remainingHighlights -= kept.length;
		const title = (doc.title?.trim() || basenameWithoutExt(doc.pdfPath)).trim();
		const author = (doc.author?.trim() || 'Unknown').trim();
		const year = (doc.year?.trim() || '').trim();
		const tags = doc.tags && doc.tags.length > 0 ? doc.tags : ['pdf-annotations'];
		const noteFilename = `${sanitizeFilename(title)} - Annotations.md`;
		const pagesCovered = [...new Set(kept.map((h) => h.page))].sort((a, b) => a - b);
		const markdownContent = renderNoteMarkdown(
			title,
			author,
			year,
			doc.pdfPath,
			syncedAt,
			tags,
			kept,
			vaultName,
			includeUriLinks,
			customMap,
			isPro,
		);

		notes.push({
			pdfPath: doc.pdfPath,
			noteTitle: title,
			noteFilename,
			author,
			year,
			highlightCount: kept.length,
			pagesCovered,
			tags,
			markdownContent,
			highlights: kept,
		});

		bibliographyRows.push({
			citeKey: makeCiteKey(author, year, title),
			title,
			author,
			year,
			pdfPath: doc.pdfPath,
			noteFilename,
			highlightCount: kept.length,
			pagesCoveredCount: pagesCovered.length,
			syncedAt,
		});
	}

	const syncedHighlights = notes.reduce((s, n) => s + n.highlightCount, 0);

	const basesBibliographyYaml = [
		'filters:',
		'  and:',
		'    - type == "pdf-annotations"',
		'views:',
		'  - type: table',
		'    name: "PDF Bibliography"',
		'    order:',
		'      - title',
		'      - author',
		'      - year',
		'      - highlight_count',
		'      - pages_covered',
		'      - synced_at',
		'      - pdf_path',
	].join('\n');

	const bibLines = [
		'| Title | Author | Year | Highlights | Pages | Source PDF |',
		'| --- | --- | --- | --- | --- | --- |',
		...bibliographyRows.map(
			(r) =>
				`| ${r.title} | ${r.author} | ${r.year || '-'} | ${r.highlightCount} | ${r.pagesCoveredCount} | [[${r.pdfPath}]] |`,
		),
	];
	const bibliographyMarkdown = bibLines.join('\n');

	const bibtexContent = bibliographyRows
		.map((r) =>
			[
				`@article{${r.citeKey},`,
				`  title = {${r.title}},`,
				`  author = {${r.author}},`,
				`  year = {${r.year || 'n.d.'}},`,
				`  file = {${r.pdfPath}}`,
				'}',
			].join('\n'),
		)
		.join('\n\n');

	const csvHeader = 'citeKey,title,author,year,pdfPath,highlightCount,pagesCovered,syncedAt';
	const csvRows = bibliographyRows.map((r) =>
		[
			csvEscape(r.citeKey),
			csvEscape(r.title),
			csvEscape(r.author),
			csvEscape(r.year),
			csvEscape(r.pdfPath),
			r.highlightCount,
			r.pagesCoveredCount,
			csvEscape(r.syncedAt),
		].join(','),
	);
	const csvContent = [csvHeader, ...csvRows].join('\n');

	return {
		totalDocuments,
		syncedDocuments: notes.length,
		totalHighlights,
		syncedHighlights,
		truncatedByFreeLimit,
		lockedFeatures,
		notes,
		bibliographyRows,
		basesBibliographyYaml,
		bibliographyMarkdown,
		bibtexContent,
		csvContent,
	};
}

export function planIncrementalAnnotationMerge(
	existingNote: string,
	incoming: PdfHighlightRecord[],
	pdfPath: string,
	vaultName = '',
	customColorCallouts?: Record<string, string>,
	isPro = false,
): IncrementalMergePlan {
	const existingIds = new Set<string>();
	const idRe = /<!--\s*pdf-hl:([a-f0-9]+)\s*-->/gi;
	let m: RegExpExecArray | null = idRe.exec(existingNote);
	while (m) {
		if (m[1]) existingIds.add(m[1].toLowerCase());
		m = idRe.exec(existingNote);
	}

	const toAdd: PdfHighlightRecord[] = [];
	let skippedDuplicateCount = 0;
	for (const hl of incoming) {
		if (existingIds.has(hl.id.toLowerCase())) {
			skippedDuplicateCount += 1;
		} else {
			toAdd.push(hl);
		}
	}

	if (toAdd.length === 0) {
		return {
			addedCount: 0,
			skippedDuplicateCount,
			mergedContent: existingNote,
		};
	}

	const appended = toAdd
		.map((hl) => renderHighlightCallout(hl, pdfPath, vaultName, true, customColorCallouts, isPro))
		.join('\n\n');

	const trimmedExisting = existingNote.trimEnd();
	const mergedContent = trimmedExisting ? `${trimmedExisting}\n\n${appended}\n` : `${appended}\n`;
	return {
		addedCount: toAdd.length,
		skippedDuplicateCount,
		mergedContent,
	};
}
