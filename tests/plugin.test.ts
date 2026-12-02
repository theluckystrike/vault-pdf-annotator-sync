import { describe, expect, it } from 'vitest';
import { App } from 'obsidian';
import VaultPdfAnnotatorSyncPlugin from '../src/main';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';
import { isPro, SPONSOR_MONTHLY_URL, SPONSOR_ONE_TIME_URL } from '../src/pro';
import manifest from '../manifest.json';

describe('VaultPdfAnnotatorSyncPlugin lifecycle', () => {
	it('normalizes settings safely within defaults', () => {
		expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		const normalized = normalizeSettings({
			pdfSourceFolder: '  Library/PDFs  ',
			notesOutputFolder: '  Literature  ',
			bibliographyFile: '  Bib.base  ',
			customColorCalloutsCsv: '  blue=info  ',
			includeUriLinks: false,
			defaultTag: '  #research  ',
		});
		expect(normalized.pdfSourceFolder).toBe('Library/PDFs');
		expect(normalized.notesOutputFolder).toBe('Literature');
		expect(normalized.bibliographyFile).toBe('Bib.base');
		expect(normalized.customColorCalloutsCsv).toBe('blue=info');
		expect(normalized.includeUriLinks).toBe(false);
		expect(normalized.defaultTag).toBe('research');
	});

	it('exposes the live GitHub Sponsors tier URLs', () => {
		expect(SPONSOR_ONE_TIME_URL).toBe(
			'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565',
		);
		expect(SPONSOR_MONTHLY_URL).toBe(
			'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564',
		);
	});

	it('loads and unloads cleanly with Free Pro state', async () => {
		const app = new App();
		const plugin = new VaultPdfAnnotatorSyncPlugin(app, manifest);
		await plugin.onload();
		expect(plugin.pro).not.toBeNull();
		expect(isPro()).toBe(false);
		expect(plugin.settings.pdfSourceFolder).toBe('Papers');
		plugin.onunload();
		expect(plugin.pro).toBeNull();
		expect(plugin.openModals.size).toBe(0);
	});

	it('evaluates existing synced notes cleanly on an empty vault', async () => {
		const app = new App();
		const plugin = new VaultPdfAnnotatorSyncPlugin(app, manifest);
		await plugin.onload();
		const report = plugin.evaluateExistingSyncedNotes();
		expect(report.syncedDocuments).toBe(0);
		expect(report.notes).toEqual([]);
		plugin.onunload();
	});
});
