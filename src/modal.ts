import { Modal, type App } from 'obsidian';
import {
	buildPdfAnnotationSync,
	parseColorMapSetting,
	type PdfSyncReport,
} from './engine';
import type VaultPdfAnnotatorSyncPlugin from './main';
import { CUSTOM_COLORS_PRO_LEAD, isPro, proNotice } from './pro';

export function renderBibliographyTable(container: HTMLElement, report: PdfSyncReport): void {
	container.empty();
	const summary = container.createDiv({ cls: 'vpas-summary' });
	summary.createSpan({
		text: `${report.syncedDocuments} PDF(s) synced, ${report.syncedHighlights} highlights`,
	});
	if (report.truncatedByFreeLimit) {
		summary.createSpan({
			text: 'Free limit reached (1 PDF / 150 highlights)',
			cls: 'vpas-limit-alert',
		});
	}

	if (report.bibliographyRows.length === 0) {
		container.createEl('p', {
			text: 'No PDF annotations loaded yet.',
			cls: 'vpas-empty',
		});
		return;
	}

	const table = container.createEl('table', { cls: 'vpas-table' });
	const headRow = table.createEl('thead').createEl('tr');
	for (const h of ['Title', 'Author', 'Year', 'Highlights', 'Pages']) {
		headRow.createEl('th', { text: h });
	}
	const tbody = table.createEl('tbody');
	for (const row of report.bibliographyRows) {
		const tr = tbody.createEl('tr');
		tr.createEl('td', { text: row.title });
		tr.createEl('td', { text: row.author });
		tr.createEl('td', { text: row.year || '-' });
		tr.createEl('td', { text: String(row.highlightCount) });
		tr.createEl('td', { text: String(row.pagesCoveredCount) });
	}
}

export class VaultPdfAnnotatorSyncModal extends Modal {
	private plugin: VaultPdfAnnotatorSyncPlugin;
	private pdfPath: string;
	private titleText: string;
	private authorText: string;
	private yearText: string;
	private rawInput: string;
	private previewEl: HTMLElement | null = null;
	private currentReport: PdfSyncReport | null = null;

	constructor(app: App, plugin: VaultPdfAnnotatorSyncPlugin, initialPdfPath = '') {
		super(app);
		this.plugin = plugin;
		this.pdfPath = initialPdfPath || `${plugin.settings.pdfSourceFolder}/Sample-Paper.pdf`;
		this.titleText = '';
		this.authorText = '';
		this.yearText = '2026';
		this.rawInput =
			'[p. 4] (yellow) "Local-first tools keep notes readable as plain Markdown." // Core principle\n[p. 12] (green) "Page jump links open the exact PDF page in one click."';
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('vpas-modal');

		contentEl.createEl('h2', { text: 'PDF annotation sync workbench' });

		const form = contentEl.createDiv({ cls: 'vpas-form' });
		const addField = (label: string, value: string, onInput: (v: string) => void): void => {
			const wrap = form.createDiv({ cls: 'vpas-field' });
			wrap.createEl('label', { text: label });
			const input = wrap.createEl('input', { type: 'text', value });
			input.addEventListener('input', () => {
				onInput(input.value);
				this.refresh();
			});
		};

		addField('PDF vault path', this.pdfPath, (v) => {
			this.pdfPath = v.trim();
		});
		addField('Author', this.authorText, (v) => {
			this.authorText = v.trim();
		});
		addField('Year', this.yearText, (v) => {
			this.yearText = v.trim();
		});

		const textWrap = contentEl.createDiv({ cls: 'vpas-textarea-wrap' });
		textWrap.createEl('label', { text: 'Annotations JSON or [p. N] (color) "quote" lines' });
		const textarea = textWrap.createEl('textarea', { cls: 'vpas-textarea' });
		textarea.value = this.rawInput;
		textarea.addEventListener('input', () => {
			this.rawInput = textarea.value;
			this.refresh();
		});

		const actions = contentEl.createDiv({ cls: 'vpas-actions' });
		const writeBtn = actions.createEl('button', {
			text: 'Sync note to vault',
			cls: 'mod-cta',
			attr: { type: 'button' },
		});
		writeBtn.addEventListener('click', () => {
			if (this.currentReport?.notes[0]) {
				void this.plugin.writeSyncedNoteToVault(this.currentReport.notes[0]);
			}
		});

		const copyBtn = actions.createEl('button', {
			text: 'Copy Markdown',
			attr: { type: 'button' },
		});
		copyBtn.addEventListener('click', () => {
			const note = this.currentReport?.notes[0];
			if (note) {
				void this.plugin.copyNoteMarkdown(note.markdownContent);
			}
		});

		const exportBtn = actions.createEl('button', {
			text: 'Export BibTeX and CSV (Pro)',
			attr: { type: 'button' },
		});
		exportBtn.addEventListener('click', () => {
			if (this.currentReport) {
				void this.plugin.exportBibliographyToVault(this.currentReport);
			}
		});

		this.previewEl = contentEl.createDiv({ cls: 'vpas-preview' });
		this.refresh();
	}

	private refresh(): void {
		if (!this.previewEl) return;
		const customMap = parseColorMapSetting(this.plugin.settings.customColorCalloutsCsv);
		const hasCustomColors = Object.keys(customMap).length > 0;
		if (hasCustomColors && !isPro()) {
			proNotice(CUSTOM_COLORS_PRO_LEAD);
		}
		const report = buildPdfAnnotationSync({
			documents: [
				{
					pdfPath: this.pdfPath,
					title: this.titleText || undefined,
					author: this.authorText || undefined,
					year: this.yearText || undefined,
					tags: [this.plugin.settings.defaultTag],
					rawAnnotations: this.rawInput,
				},
			],
			vaultName: this.app.vault.getName(),
			customColorCallouts: customMap,
			includeUriLinks: this.plugin.settings.includeUriLinks,
			isPro: isPro(),
		});
		this.currentReport = report;
		this.previewEl.empty();
		renderBibliographyTable(this.previewEl, report);
		if (report.notes[0]) {
			this.previewEl.createEl('pre', {
				text: report.notes[0].markdownContent,
				cls: 'vpas-code',
			});
		}
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
		this.previewEl = null;
	}
}
