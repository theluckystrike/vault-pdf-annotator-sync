// Pro facade through GitHub Sponsors + /pro/go attribution links.
// product.yaml holds the matching configuration values.
import type { SponsorsConfig, SponsorsManager } from './license/index';
import { proValueCardUrl, showProNoticeWithWhatPro } from './license/github-obsidian';
import type { Notice } from 'obsidian';

export const PLUGIN_ID = 'vault-pdf-annotator-sync';
export const PRO_LABEL = 'Pro';
export const UPGRADE_COMMAND_ID = 'upgrade-to-pro';
export const UPGRADE_COMMAND_NAME = `Upgrade to ${PRO_LABEL}`;

export const SPONSOR_ONE_TIME_URL =
	'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565';
export const SPONSOR_MONTHLY_URL =
	'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564';

export const SPONSORS: SponsorsConfig = {
	clientId: 'Ov23lic5UPGPZqhBlBGg',
	sponsorLogin: 'theluckystrike',
	minMonthlyUsd: 9,
	oneTimeUsd: 29,
	oneTimeMonths: 0,
	scope: 'read:user',
};

export const PRO_UI = {
	proSummary:
		'Pro adds batch-folder sync up to 500 PDFs and 5,000 highlights, custom color-to-callout routing, live Bases bibliography index files, and BibTeX and CSV export.',
	priceText:
		'Sponsor $29 once (Tier 2, next $49, final $79) or $9 a month on GitHub Sponsors.',
};

export const BATCH_SYNC_PRO_LEAD = `Batch-folder sync across multiple PDFs requires ${PRO_LABEL}.`;
export const CUSTOM_COLORS_PRO_LEAD = `Custom color-to-callout mapping requires ${PRO_LABEL}.`;
export const BASES_INDEX_PRO_LEAD = `Writing live Bases bibliography index files requires ${PRO_LABEL}.`;
export const BIBTEX_EXPORT_PRO_LEAD = `Exporting BibTeX and CSV bibliography files requires ${PRO_LABEL}.`;

type ProListener = () => void;

let manager: SponsorsManager | null = null;
let unbindManager: (() => void) | null = null;
let whatPro: (() => void) | null = null;
const listeners = new Set<ProListener>();

export function isPro(): boolean {
	return manager?.isPro() ?? false;
}

export function onProChange(cb: ProListener): () => void {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
}

export function bindPro(pro: SponsorsManager): void {
	unbindManager?.();
	manager = pro;
	unbindManager = pro.onChange(() => {
		for (const cb of [...listeners]) cb();
	});
}

export function bindWhatPro(open: (() => void) | null): void {
	whatPro = open;
}

export function resetPro(): void {
	unbindManager?.();
	unbindManager = null;
	manager = null;
	whatPro = null;
	listeners.clear();
}

export function proNotice(lead: string): Notice | null {
	return showProNoticeWithWhatPro(manager, lead, () => whatPro?.());
}

export function proGoUrl(surface: string): string {
	return proValueCardUrl(PLUGIN_ID, surface);
}

export function openUpgradePage(surface = 'command'): string {
	const url = proGoUrl(surface);
	window.open(url);
	return url;
}
