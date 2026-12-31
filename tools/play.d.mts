export function notes(files: string[], read: (file: string) => string, version: string, from: string, subjects: string[], languages: string[]): { language: string; text: string }[]
export function stateOf(releases: { activeArtifacts?: { versionCode: number }[]; releaseLifecycleState?: string }[] | undefined, version: string): string
