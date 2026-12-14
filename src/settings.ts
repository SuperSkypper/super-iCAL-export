import {AbstractInputSuggest, App, ButtonComponent, Modal, normalizePath, Notice, PluginSettingTab, requireApiVersion, Setting, TFolder} from 'obsidian';
import SimpleIcalExportPlugin from './main';

export type UpdateIntervalUnit = 'disabled' | 'minutes' | 'hours' | 'days' | 'months';

export interface IcalCalendarSettings {
	id: string;
	name: string;
	datePropertyName: string;
	outputFolderPath: string;
	outputFileName: string;
	updateIntervalValue: number;
	updateIntervalUnit: UpdateIntervalUnit;
}

export interface SimpleIcalExportSettings {
	calendars: IcalCalendarSettings[];
	activeCalendarId: string;
	showStatusBarUpdates: boolean;
	hideEventIdProperty: boolean;
	removeTitleTimestamps: boolean;
	developerMode: boolean;
}

export function createDefaultCalendarSettings(index = 1): IcalCalendarSettings {
	return {
		id: `calendar-${index}`,
		name: `Calendar ${index}`,
		datePropertyName: '',
		outputFolderPath: '',
		outputFileName: index === 1 ? 'calendar.ics' : `calendar-${index}.ics`,
		updateIntervalValue: 60,
		updateIntervalUnit: 'disabled'
	};
}

export const DEFAULT_SETTINGS: SimpleIcalExportSettings = {
	calendars: [createDefaultCalendarSettings()],
	activeCalendarId: 'calendar-1',
	showStatusBarUpdates: true,
	hideEventIdProperty: true,
	removeTitleTimestamps: false,
	developerMode: false
};

interface SettingsRow {
	name: string;
	desc?: string;
	searchable?: boolean;
	visible?: () => boolean;
	render: (setting: Setting) => void;
}

function markDestructive(button: ButtonComponent): ButtonComponent {
	if (requireApiVersion('1.13.0')) return button.setDestructive();
	button.buttonEl.addClass('mod-warning');
	return button;
}

export class SimpleIcalExportSettingTab extends PluginSettingTab {
	plugin: SimpleIcalExportPlugin;

	constructor(app: App, plugin: SimpleIcalExportPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		this.renderLegacySettings();
	}

	private renderLegacySettings(): void {
		this.containerEl.empty();
		for (const definition of this.getSettingDefinitions()) {
			if (definition.visible?.() === false) continue;
			const setting = new Setting(this.containerEl).setName(definition.name);
			if (definition.desc !== undefined) setting.setDesc(definition.desc);
			definition.render(setting);
		}
	}

	private refreshSettings(): void {
		if (requireApiVersion('1.13.0')) {
			this.update();
		} else {
			this.renderLegacySettings();
		}
	}

	private renderCalendarTabs(containerEl: HTMLElement): void {
		const tabsEl = containerEl.createDiv({cls: 'simple-ical-export-tabs'});

		for (const calendar of this.plugin.settings.calendars) {
			const tabEl = tabsEl.createEl('button', {
				cls: 'simple-ical-export-tab',
				text: calendar.name,
				type: 'button'
			});
			tabEl.toggleClass('is-active', calendar.id === this.plugin.settings.activeCalendarId);
			tabEl.addEventListener('click', () => {
				void this.selectCalendar(calendar.id);
			});
		}

		const addTabEl = tabsEl.createEl('button', {
			cls: 'simple-ical-export-tab simple-ical-export-add-tab',
			text: '+',
			type: 'button'
		});
		addTabEl.setAttr('aria-label', 'Add calendar');
		addTabEl.addEventListener('click', () => {
			void this.addCalendar();
		});
	}

	private async selectCalendar(calendarId: string): Promise<void> {
		this.plugin.settings.activeCalendarId = calendarId;
		await this.plugin.saveSettings();
		this.refreshSettings();
	}

	private async addCalendar(): Promise<void> {
		const calendar = this.plugin.createCalendarSettings();
		this.plugin.settings.calendars.push(calendar);
		this.plugin.settings.activeCalendarId = calendar.id;
		await this.plugin.saveSettings();
		this.refreshSettings();
	}

	getSettingDefinitions(): SettingsRow[] {
		const calendar = this.plugin.getActiveCalendarSettings();
		return [
			{
				name: '',
				searchable: false,
				render: (setting) => {
					setting.settingEl.addClass('simple-ical-export-tabs-row');
					this.renderCalendarTabs(setting.settingEl);
				}
			},
			{
				name: 'Calendar name',
				render: (setting) => {
					setting
						.then((setting) => setting.settingEl.addClasses(['simple-ical-export-setting-block', 'simple-ical-export-delete-calendar-setting']))
						.addText(text => text
							.setPlaceholder('Calendar 1')
							.setValue(calendar.name)
							.then((text) => text.inputEl.addClass('simple-ical-export-text-input'))
							.onChange(async (value) => {
								calendar.name = value.trim() || 'Calendar';
								await this.plugin.saveSettings();
							}))
						.addButton(button => {
							markDestructive(button.setButtonText('Delete calendar'))
								.onClick(() => {
									new DeleteCalendarConfirmModal(this.app, calendar.name, async () => {
										this.plugin.deleteCalendarSettings(calendar.id);
										await this.plugin.saveSettings();
										this.refreshSettings();
									}).open();
								});
							button.buttonEl.toggle(this.plugin.settings.calendars.length > 1);
						});
				}
			},
			{
				name: 'Choose date property',
				render: (setting) => {
					setting.settingEl.addClass('simple-ical-export-setting-block');

					setting.addText(text => text
						.setPlaceholder('Date')
						.setValue(calendar.datePropertyName)
						.then((text) => {
							text.inputEl.addClass('simple-ical-export-text-input');
							new FrontmatterPropertySuggest(this.app, text.inputEl, async (propertyName) => {
								calendar.datePropertyName = propertyName;
								await this.plugin.saveSettings();
							});
						})
						.onChange(async (value) => {
							calendar.datePropertyName = value;
							await this.plugin.saveSettings();
						}));
				}
			},
			{
				name: 'Choose folder location',
				render: (setting) => {
					setting
						.then((setting) => setting.settingEl.addClass('simple-ical-export-setting-block'))
						.addText(text => text
							.setPlaceholder('Archive/calendars')
							.setValue(calendar.outputFolderPath)
							.then((text) => {
								text.inputEl.addClass('simple-ical-export-text-input');
								new FolderSuggest(this.app, text.inputEl, async (folderPath) => {
									calendar.outputFolderPath = folderPath;
									await this.plugin.saveSettings();
								});
							})
							.onChange(async (value) => {
								calendar.outputFolderPath = normalizePath(value);
								await this.plugin.saveSettings();
							}));
				}
			},
			{
				name: 'Choose file name',
				render: (setting) => {
					setting
						.then((setting) => setting.settingEl.addClass('simple-ical-export-setting-block'))
						.addText(text => text
							.setPlaceholder('Calendar.ics')
							.setValue(calendar.outputFileName)
							.then((text) => text.inputEl.addClass('simple-ical-export-text-input'))
							.onChange(async (value) => {
								calendar.outputFileName = value;
								await this.plugin.saveSettings();
							}));
				}
			},
			{
				name: 'Update interval',
				render: (setting) => {
					setting
						.then((setting) => setting.settingEl.addClass('simple-ical-export-interval-setting'))
						.addText(text => text
							.setPlaceholder('60')
							.setValue(String(calendar.updateIntervalValue))
							.then((text) => {
								text.inputEl.addClass('simple-ical-export-interval-input');
								text.inputEl.toggle(calendar.updateIntervalUnit !== 'disabled');
							})
							.onChange(async (value) => {
								const intervalValue = Number.parseInt(value, 10);
								calendar.updateIntervalValue = Number.isFinite(intervalValue) && intervalValue > 0 ? intervalValue : 1;
								await this.plugin.saveSettings();
							}))
						.addDropdown(dropdown => dropdown
							.addOption('disabled', 'Disabled')
							.addOption('minutes', 'Minutes')
							.addOption('hours', 'Hours')
							.addOption('days', 'Days')
							.addOption('months', 'Months')
							.setValue(calendar.updateIntervalUnit)
							.onChange(async (value: UpdateIntervalUnit) => {
								calendar.updateIntervalUnit = value;
								await this.plugin.saveSettings();
								this.refreshSettings();
							}));
				}
			},
			{
				name: 'Update now',
				render: (setting) => {
					setting
						.then((setting) => setting.settingEl.addClass('simple-ical-export-update-now-setting'))
						.addButton(button => button
							.setButtonText('Update now')
							.setCta()
							.onClick(() => {
								void this.plugin.updateIcalNow(calendar);
							}));
				}
			},
			{
				name: 'Show status bar updates',
				render: (setting) => {
					setting
						.addToggle(toggle => toggle
							.setValue(this.plugin.settings.showStatusBarUpdates)
							.onChange(async (value) => {
								this.plugin.settings.showStatusBarUpdates = value;
								await this.plugin.saveSettings();
							}));
				}
			},
			{
				name: 'Hide event ID property',
				render: (setting) => {
					setting
						.addToggle(toggle => toggle
							.setValue(this.plugin.settings.hideEventIdProperty)
							.onChange(async (value) => {
								this.plugin.settings.hideEventIdProperty = value;
								await this.plugin.saveSettings();
							}));
				}
			},
			{
				name: 'Remove leading timestamps from event titles',
				desc: 'Exports “251114-1239 meeting” as “meeting” in all calendars. Note names stay unchanged.',
				render: (setting) => {
					setting
						.addToggle(toggle => toggle
							.setValue(this.plugin.settings.removeTitleTimestamps)
							.onChange(async (value) => {
								this.plugin.settings.removeTitleTimestamps = value;
								await this.plugin.saveSettings();
							}));
				}
			},
			{
				name: 'Developer tools',
				render: (setting) => {
					setting.setHeading();
				}
			},
			{
				name: 'Developer mode',
				desc: 'Enables extra controls for debugging.',
				render: (setting) => {
					setting
						.addToggle(toggle => toggle
							.setValue(this.plugin.settings.developerMode)
							.onChange(async (value) => {
								this.plugin.settings.developerMode = value;
								await this.plugin.saveSettings();
								this.refreshSettings();
							}));
				}
			},
			{
				name: 'Restart plugin',
				desc: 'Disables and enables the plugin.',
				visible: () => this.plugin.settings.developerMode,
				render: (setting) => {
					setting
						.then((setting) => setting.settingEl.addClass('simple-ical-export-developer-action'))
						.addButton(button => button
							.setButtonText('Restart plugin')
							.setCta()
							.onClick(() => {
								void this.restartPlugin();
							}));
				}
			}
		];
	}

	private async restartPlugin(): Promise<void> {
		type PluginManager = {
			disablePlugin?: (pluginId: string) => Promise<void>;
			enablePlugin?: (pluginId: string) => Promise<void>;
		};
		type SettingManager = {
			open?: () => void;
			openTabById?: (tabId: string) => void;
		};

		const appWithInternals = this.app as App & {
			plugins?: PluginManager;
			setting?: SettingManager;
		};
		const pluginManager = appWithInternals.plugins;

		if (!pluginManager?.disablePlugin || !pluginManager.enablePlugin) {
			new Notice('Plugin restart is not available in this Obsidian version.');
			return;
		}

		const pluginId = this.plugin.manifest.id;
		new Notice('Restarting the plugin...');
		await pluginManager.disablePlugin(pluginId);
		await pluginManager.enablePlugin(pluginId);
		window.setTimeout(() => {
			appWithInternals.setting?.open?.();
			appWithInternals.setting?.openTabById?.(pluginId);
		}, 150);
	}
}

class DeleteCalendarConfirmModal extends Modal {
	constructor(
		app: App,
		private readonly calendarName: string,
		private readonly onConfirm: () => void | Promise<void>
	) {
		super(app);
	}

	onOpen(): void {
		const {contentEl} = this;
		contentEl.empty();
		contentEl.addClass('simple-ical-export-confirm-modal');
		contentEl.createEl('h2', {text: 'Delete calendar'});
		contentEl.createEl('p', {
			text: `Delete "${this.calendarName}"? This removes the tab settings, but does not delete any existing .ics file.`
		});

		const buttonsEl = contentEl.createDiv({cls: 'simple-ical-export-confirm-actions'});
		new Setting(buttonsEl)
			.addButton(button => button
				.setButtonText('Cancel')
				.onClick(() => this.close()))
			.addButton(button => markDestructive(button.setButtonText('Delete calendar'))
				.setCta()
				.onClick(async () => {
					await this.onConfirm();
					this.close();
				}));
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

class FrontmatterPropertySuggest extends AbstractInputSuggest<string> {
	constructor(
		app: App,
		inputEl: HTMLInputElement,
		private readonly onChoose: (propertyName: string) => void | Promise<void>
	) {
		super(app, inputEl);
	}

	protected getSuggestions(query: string): string[] {
		const normalizedQuery = query.trim().toLowerCase();

		if (!normalizedQuery) {
			return [];
		}

		return this.getFrontmatterPropertyNames()
			.filter((propertyName) => propertyName.toLowerCase().includes(normalizedQuery))
			.slice(0, 12);
	}

	renderSuggestion(propertyName: string, el: HTMLElement): void {
		el.setText(propertyName);
	}

	selectSuggestion(propertyName: string): void {
		this.setValue(propertyName);
		void this.onChoose(propertyName);
		this.close();
	}

	private getFrontmatterPropertyNames(): string[] {
		const propertyNames = new Set<string>();

		for (const file of this.app.vault.getMarkdownFiles()) {
			const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;

			if (!frontmatter) {
				continue;
			}

			for (const propertyName of Object.keys(frontmatter)) {
				if (propertyName !== 'position') {
					propertyNames.add(propertyName);
				}
			}
		}

		return [...propertyNames].sort((a, b) => a.localeCompare(b));
	}
}

class FolderSuggest extends AbstractInputSuggest<string> {
	constructor(
		app: App,
		inputEl: HTMLInputElement,
		private readonly onChoose: (folderPath: string) => void | Promise<void>
	) {
		super(app, inputEl);
	}

	protected getSuggestions(query: string): string[] {
		const normalizedQuery = query.trim().toLowerCase();
		const vault = this.app.vault;
		const loadedFolders = requireApiVersion('1.6.6')
			? vault.getAllFolders(false)
			: vault.getAllLoadedFiles().filter((file): file is TFolder => file instanceof TFolder);
		const folders = loadedFolders
			.map((folder) => folder.path)
			.filter((folderPath) => folderPath !== '/')
			.sort((a, b) => a.localeCompare(b));

		if (!normalizedQuery) {
			return folders.slice(0, 12);
		}

		return folders
			.filter((folderPath) => folderPath.toLowerCase().includes(normalizedQuery))
			.slice(0, 12);
	}

	renderSuggestion(folderPath: string, el: HTMLElement): void {
		el.setText(folderPath);
	}

	selectSuggestion(folderPath: string): void {
		this.setValue(folderPath);
		void this.onChoose(folderPath);
		this.close();
	}
}
