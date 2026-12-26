import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from "discord.js";
import { emoji, type EmojiKey } from "./emojis.ts";

/** Zuko single dark neutral accent color across all panels and notices (no green/red/yellow bars). */
export const DEFAULT_EMBED_COLOR = 0x18191c;

export interface V2SectionItem {
  markdown: string;
  thumbnailUrl?: string;
  thumbnailAlt?: string;
}

export interface V2PanelOptions {
  bannerUrl?: string;
  title?: string;
  subtitle?: string;
  thumbnailUrl?: string;
  thumbnailAlt?: string;
  body?: string;
  sections?: (string | V2SectionItem)[];
  imageUrl?: string;
  imageAlt?: string;
  footer?: string;
  innerRows?: ActionRowBuilder<ButtonBuilder>[];
  files?: AttachmentBuilder[];
  accentColor?: number;
  dividers?: boolean;
  ephemeral?: boolean;
}

export interface V2Payload {
  flags: number;
  components: ContainerBuilder[];
  files: AttachmentBuilder[];
  attachments: [];
  allowedMentions: { parse: [] };
}

export interface PlainTextPayload {
  content: string;
  files?: AttachmentBuilder[];
  allowedMentions: { parse: [] };
}

export function plainHeader(iconKey: EmojiKey, title: string, trailKey?: EmojiKey): string {
  const base = `${emoji(iconKey)}   **${title.toLowerCase()}**`;
  return trailKey ? `${base}   ${emoji(trailKey)}` : base;
}

export function plainLine(iconKey: EmojiKey, label: string, value: string): string {
  return `${emoji(iconKey)}   **${label.toLowerCase()}**  ·  ${value}`;
}

export function plainSub(text: string): string {
  return `-# ${text}`;
}

function addSpacer(container: ContainerBuilder, divider: boolean): void {
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(divider).setSpacing(SeparatorSpacingSize.Small)
  );
}

/**
 * Builds a single-container Zuko-styled Components V2 panel:
 * uniform 0x18191C accent, `dividers = false` blank spacing, lowercase styling, and `-#` subtext.
 */
export function v2Panel(opts: V2PanelOptions): V2Payload {
  const divider = opts.dividers ?? false;
  const container = new ContainerBuilder().setAccentColor(opts.accentColor ?? DEFAULT_EMBED_COLOR);
  let hasContent = false;

  if (opts.bannerUrl) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(opts.bannerUrl))
    );
    hasContent = true;
  }

  const headerLines: string[] = [];
  if (opts.title) headerLines.push(opts.title);
  if (opts.subtitle) headerLines.push(plainSub(opts.subtitle));

  if (headerLines.length > 0) {
    if (hasContent) addSpacer(container, divider);
    const headerText = headerLines.join("\n");
    if (opts.thumbnailUrl) {
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerText))
          .setThumbnailAccessory(
            new ThumbnailBuilder()
              .setURL(opts.thumbnailUrl)
              .setDescription(opts.thumbnailAlt ?? "Thumbnail")
          )
      );
    } else {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(headerText));
    }
    hasContent = true;
  }

  if (opts.body) {
    if (hasContent) addSpacer(container, divider);
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(opts.body));
    hasContent = true;
  }

  if (opts.sections && opts.sections.length > 0) {
    for (const sec of opts.sections) {
      if (hasContent) addSpacer(container, divider);
      if (typeof sec === "string") {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(sec));
      } else if (sec.thumbnailUrl) {
        container.addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(sec.markdown))
            .setThumbnailAccessory(
              new ThumbnailBuilder()
                .setURL(sec.thumbnailUrl)
                .setDescription(sec.thumbnailAlt ?? "Sprite")
            )
        );
      } else {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(sec.markdown));
      }
      hasContent = true;
    }
  }

  if (opts.imageUrl) {
    if (hasContent) addSpacer(container, divider);
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder()
          .setURL(opts.imageUrl)
          .setDescription(opts.imageAlt ?? "Image")
      )
    );
    hasContent = true;
  }

  if (opts.footer) {
    if (hasContent) addSpacer(container, false);
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(plainSub(opts.footer)));
    hasContent = true;
  }

  if (opts.innerRows && opts.innerRows.length > 0) {
    if (hasContent) addSpacer(container, divider);
    for (const row of opts.innerRows) {
      container.addActionRowComponents(row);
    }
  }

  const flags = opts.ephemeral
    ? MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    : MessageFlags.IsComponentsV2;

  return {
    flags,
    components: [container],
    files: opts.files ?? [],
    attachments: [],
    allowedMentions: { parse: [] },
  };
}

/** Zuko notice card used for confirmations, permission checks, and status warnings. */
export function v2Notice(text: string, ephemeral = false): V2Payload {
  return v2Panel({ body: text, ephemeral });
}
