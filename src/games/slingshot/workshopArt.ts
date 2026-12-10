import type Phaser from 'phaser'

const ART_URLS = import.meta.glob<string>('./art/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function workshopTexture(name: string): string {
  return `sl-workshop-${name}`
}

export function preloadWorkshopArt(loader: Phaser.Loader.LoaderPlugin): void {
  for (const [path, url] of Object.entries(ART_URLS)) {
    loader.image(workshopTexture(path.slice('./art/'.length, -'.webp'.length)), url)
  }
}
