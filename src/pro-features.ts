import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'batch-folder-sync',
		line: 'Sync an entire folder of up to 500 PDFs and 5,000 highlights into structured callout notes in one pass.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(BATCH_SYNC_PRO_LEAD); return 0; }',
		},
	},
	{
		id: 'custom-color-callouts',
		line: 'Map unlimited PDF highlight colors to custom Obsidian callout types such as info, abstract, or important.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (hasCustomColors && !isPro()) { proNotice(CUSTOM_COLORS_PRO_LEAD); }',
		},
	},
	{
		id: 'bases-bibliography-sync',
		line: 'Write and refresh a live Obsidian Bases .base bibliography view covering all synced PDF annotation notes.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(BASES_INDEX_PRO_LEAD); return; }',
		},
	},
	{
		id: 'bibtex-csv-export',
		line: 'Export bibliography metadata from synced PDFs directly into vault .bib BibTeX and RFC-4180 .csv files.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(BIBTEX_EXPORT_PRO_LEAD); return; }',
		},
	},
];
