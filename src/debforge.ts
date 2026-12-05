
export type ProjectFile = {
  path: string;
  content: string;
};

export type TweakProject = {
  name: string;
  bundleId: string;
  version: string;
  author: string;
  architecture: "iphoneos-arm" | "iphoneos-arm64";
  rootless: boolean;
  minimumIOS: string;
  language: string;
  description: string;
  files: ProjectFile[];
  dependencies: string[];
  notes: string[];
};

export type GenerationResult = {
  project: TweakProject;
  explanation: string;
};

export const MAX_FILES = 40;
export const MAX_FILE_SIZE = 100_000;
export const MAX_TOTAL_SIZE = 1_000_000;

export function validateProjectShape(
  value: unknown
): value is GenerationResult {
  if (!value || typeof value !== "object") return false;

  const result = value as Record<string, any>;
  const project = result.project;

  if (!project || typeof project !== "object") return false;

  if (
    typeof project.name !== "string" ||
    typeof project.bundleId !== "string" ||
    typeof project.version !== "string" ||
    typeof project.author !== "string" ||
    typeof project.minimumIOS !== "string" ||
    typeof project.description !== "string" ||
    !Array.isArray(project.files) ||
    !Array.isArray(project.dependencies) ||
    !Array.isArray(project.notes)
  ) return false;

  if (project.files.length > MAX_FILES) return false;

  return project.files.every(
    (file: any) =>
      typeof file.path === "string" &&
      typeof file.content === "string"
  ) && typeof result.explanation === "string";
}
