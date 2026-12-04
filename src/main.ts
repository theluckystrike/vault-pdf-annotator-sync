import { Modal, Notice, Plugin, TFile, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildPdfAnnotationSync,
	parseColorMapSetting,
	planIncrementalAnnotationMerge,
	type PdfSourceDocument,
	type PdfSyncedNote,
	type PdfSyncReport,
} from './engine';
import { renderBibliographyTable, VaultPdfAnnotatorSyncModal } from './modal';
import {
	BASES_INDEX_PRO_LEAD,
	BATCH_SYNC_PRO_LEAD,
	BIBTEX_EXPORT_PRO_LEAD,
	bindPro,
	bindWhatPro,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	DEFAULT_SETTINGS,
	normalizeSettings,
	VaultPdfAnnotatorSyncSettingTab,
	type VaultPdfAnnotatorSyncSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class VaultPdfAnnotatorSyncPlugin extends Plugin {
	settings: VaultPdfAnnotatorSyncSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: VaultPdfAnnotatorSyncSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new VaultPdfAnnotatorSyncSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('file-text', 'Open PDF annotation sync workbench', () => {
			this.openSyncModal();
		});

		this.addCommand({
			id: 'open-pdf-annotator-sync',
			name: 'Open PDF annotation sync workbench',
			callback: () => {
				this.openSyncModal();
			},
		});

		this.addCommand({
			id: 'batch-sync-pdf-folder',
			name: 'Batch sync PDF annotation folder',
			callback: () => {
				void this.batchSyncPdfFolder();
			},
		});

		this.addCommand({
			id: 'write-bases-pdf-bibliography',
			name: 'Write Bases PDF bibliography index',
			callback: () => {
				void this.writeBasesBibliographyIndex();
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => this.openWhatPro(),
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.registerMarkdownCodeBlockProcessor('pdf-annotations-index', (_source, el) => {
			const container = el.createDiv({ cls: 'vpas-embed' });
			const report = this.evaluateExistingSyncedNotes();
			renderBibliographyTable(container, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void pro.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
	}

	openSyncModal(): void {
		const active = this.app.workspace.getActiveFile();
		const pdfPath = active && active.extension.toLowerCase() === 'pdf' ? active.path : '';
		new VaultPdfAnnotatorSyncModal(this.app, this, pdfPath).open();
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	evaluateExistingSyncedNotes(): PdfSyncReport {
		const docs: PdfSourceDocument[] = [];
		for (const file of this.app.vault.getMarkdownFiles()) {
			const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
			if (fm?.type !== 'pdf-annotations') continue;
			docs.push({
				pdfPath: typeof fm.pdf_path === 'string' ? fm.pdf_path : file.path,
				title: typeof fm.title === 'string' ? fm.title : file.basename,
				author: typeof fm.author === 'string' ? fm.author : 'Unknown',
				year: typeof fm.year === 'string' || typeof fm.year === 'number' ? String(fm.year) : '',
				highlights: [],
			});
		}
		return buildPdfAnnotationSync({
			documents: docs,
			vaultName: this.app.vault.getName(),
			isPro: isPro(),
		});
	}

	async writeSyncedNoteToVault(note: PdfSyncedNote): Promise<void> {
		const folder = normalizePath(this.settings.notesOutputFolder || 'PDF Notes');
		if (!this.app.vault.getAbstractFileByPath(folder)) {
			await this.app.vault.createFolder(folder);
		}
		const targetPath = normalizePath(`${folder}/${note.noteFilename}`);
		const existing = this.app.vault.getAbstractFileByPath(targetPath);
		const customMap = parseColorMapSetting(this.settings.customColorCalloutsCsv);

		if (existing instanceof TFile) {
			const raw = await this.app.vault.read(existing);
			const plan = planIncrementalAnnotationMerge(
				raw,
				note.highlights,
				note.pdfPath,
				this.app.vault.getName(),
				customMap,
				isPro(),
			);
			if (plan.addedCount > 0) {
				await this.app.vault.modify(existing, plan.mergedContent);
			}
			new Notice(
				`Merged ${plan.addedCount} new highlight(s), skipped ${plan.skippedDuplicateCount} duplicate(s).`,
			);
			return;
		}

		await this.app.vault.create(targetPath, note.markdownContent);
		new Notice(`Created ${targetPath} with ${note.highlightCount} highlight(s).`);
	}

	async batchSyncPdfFolder(): Promise<number> {
		if (!isPro()) {
			proNotice(BATCH_SYNC_PRO_LEAD);
			return 0;
		}
		const prefix = normalizePath(this.settings.pdfSourceFolder || 'Papers');
		const sidecars = this.app.vault
			.getFiles()
			.filter((f) => f.path.startsWith(`${prefix}/`) && f.extension.toLowerCase() === 'json');
		const docs: PdfSourceDocument[] = [];
		for (const f of sidecars) {
			const raw = await this.app.vault.cachedRead(f);
			const pdfPath = f.path.replace(/\.json$/i, '.pdf');
			docs.push({ pdfPath, rawAnnotations: raw, tags: [this.settings.defaultTag] });
		}
		const report = buildPdfAnnotationSync({
			documents: docs,
			vaultName: this.app.vault.getName(),
			customColorCallouts: parseColorMapSetting(this.settings.customColorCalloutsCsv),
			includeUriLinks: this.settings.includeUriLinks,
			isPro: true,
		});
		for (const note of report.notes) {
			await this.writeSyncedNoteToVault(note);
		}
		new Notice(`Batch synced ${report.syncedDocuments} PDF(s) (${report.syncedHighlights} highlights).`);
		return report.syncedDocuments;
	}

	async writeBasesBibliographyIndex(): Promise<void> {
		if (!isPro()) {
			proNotice(BASES_INDEX_PRO_LEAD);
			return;
		}
		const report = this.evaluateExistingSyncedNotes();
		const path = normalizePath(this.settings.bibliographyFile || 'PDF-Bibliography.base');
		const existing = this.app.vault.getAbstractFileByPath(path);
		if (existing instanceof TFile) {
			await this.app.vault.modify(existing, report.basesBibliographyYaml);
		} else {
			await this.app.vault.create(path, report.basesBibliographyYaml);
		}
		new Notice(`Updated Bases bibliography view at ${path}.`);
	}

	async exportBibliographyToVault(report: PdfSyncReport): Promise<void> {
		if (!isPro()) {
			proNotice(BIBTEX_EXPORT_PRO_LEAD);
			return;
		}
		const folder = normalizePath(this.settings.notesOutputFolder || 'PDF Notes');
		if (!this.app.vault.getAbstractFileByPath(folder)) {
			await this.app.vault.createFolder(folder);
		}
		const writeOrModify = async (p: string, content: string): Promise<void> => {
			const existing = this.app.vault.getAbstractFileByPath(p);
			if (existing instanceof TFile) {
				await this.app.vault.modify(existing, content);
			} else {
				await this.app.vault.create(p, content);
			}
		};
		await writeOrModify(normalizePath(`${folder}/bibliography.bib`), report.bibtexContent);
		await writeOrModify(normalizePath(`${folder}/bibliography.csv`), report.csvContent);
		new Notice(`Exported BibTeX and CSV bibliography to ${folder}.`);
	}

	async copyNoteMarkdown(markdown: string): Promise<void> {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(markdown);
			new Notice('Copied PDF annotation note Markdown to clipboard.');
		}
	}

	async loadSettings(): Promise<void> {
		const stored = (await this.loadData()) as Partial<VaultPdfAnnotatorSyncSettings> | null;
		this.settings = normalizeSettings(stored);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
