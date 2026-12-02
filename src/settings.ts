import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import type VaultPdfAnnotatorSyncPlugin from './main';
import {
	PLUGIN_ID,
	PRO_UI,
	SPONSOR_MONTHLY_URL,
	SPONSOR_ONE_TIME_URL,
} from './pro';

export interface VaultPdfAnnotatorSyncSettings {
	pdfSourceFolder: string;
	notesOutputFolder: string;
	bibliographyFile: string;
	customColorCalloutsCsv: string;
	includeUriLinks: boolean;
	defaultTag: string;
}

export const DEFAULT_SETTINGS: VaultPdfAnnotatorSyncSettings = {
	pdfSourceFolder: 'Papers',
	notesOutputFolder: 'PDF Notes',
	bibliographyFile: 'PDF-Bibliography.base',
	customColorCalloutsCsv: '',
	includeUriLinks: true,
	defaultTag: 'pdf-annotations',
};

export function normalizeSettings(
	raw: Partial<VaultPdfAnnotatorSyncSettings> | null | undefined,
): VaultPdfAnnotatorSyncSettings {
	const clean = (val: unknown, fallback: string): string =>
		typeof val === 'string' && val.trim() ? val.trim() : fallback;

	return {
		pdfSourceFolder: clean(raw?.pdfSourceFolder, DEFAULT_SETTINGS.pdfSourceFolder),
		notesOutputFolder: clean(raw?.notesOutputFolder, DEFAULT_SETTINGS.notesOutputFolder),
		bibliographyFile: clean(raw?.bibliographyFile, DEFAULT_SETTINGS.bibliographyFile),
		customColorCalloutsCsv:
			typeof raw?.customColorCalloutsCsv === 'string' ? raw.customColorCalloutsCsv.trim() : '',
		includeUriLinks: raw?.includeUriLinks !== false,
		defaultTag: clean(raw?.defaultTag, DEFAULT_SETTINGS.defaultTag).replace(/^#/, ''),
	};
}

export class VaultPdfAnnotatorSyncSettingTab extends PluginSettingTab {
	private plugin: VaultPdfAnnotatorSyncPlugin;

	constructor(app: App, plugin: VaultPdfAnnotatorSyncPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Sync defaults',
				items: [
					{
						name: 'PDF source folder',
						desc: 'Vault folder scanned for PDF files and sidecar annotation exports.',
						control: { type: 'text', key: 'pdfSourceFolder', placeholder: 'Papers' },
					},
					{
						name: 'Notes output folder',
						desc: 'Vault folder where structured Markdown callout notes are written.',
						control: { type: 'text', key: 'notesOutputFolder', placeholder: 'PDF Notes' },
					},
					{
						name: 'Bases bibliography file',
						desc: 'Path for the Pro Bases .base bibliography view.',
						control: {
							type: 'text',
							key: 'bibliographyFile',
							placeholder: 'PDF-Bibliography.base',
						},
					},
					{
						name: 'Custom color callouts',
						desc: 'Pro comma-separated color=callout rules such as blue=info, purple=abstract.',
						control: {
							type: 'text',
							key: 'customColorCalloutsCsv',
							placeholder: 'blue=info, purple=abstract',
						},
					},
					{
						name: 'Include page jump URIs',
						desc: 'Append obsidian://open page jump URIs alongside wikilink page anchors.',
						control: { type: 'toggle', key: 'includeUriLinks' },
					},
					{
						name: 'Default annotation tag',
						desc: 'Frontmatter tag added to every synced PDF annotation note.',
						control: { type: 'text', key: 'defaultTag', placeholder: 'pdf-annotations' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					const card = renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.priceText,
					});
					const tierRow = card.createDiv({ cls: 'vpas-tier-links' });
					tierRow.createEl('a', {
						text: 'Sponsor $29 once',
						href: SPONSOR_ONE_TIME_URL,
						cls: 'vpas-tier-link',
						attr: { target: '_blank', rel: 'noopener noreferrer' },
					});
					tierRow.createEl('a', {
						text: 'Sponsor $9 a month',
						href: SPONSOR_MONTHLY_URL,
						cls: 'vpas-tier-link',
						attr: { target: '_blank', rel: 'noopener noreferrer' },
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		this.plugin.settings = normalizeSettings({
			...this.plugin.settings,
			[key]: value,
		});
		await this.plugin.saveSettings();
	}
}
