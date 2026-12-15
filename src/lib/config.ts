import fs from 'fs';
import path from 'path';
import * as yaml from 'js-yaml';
import { z } from 'astro/zod';

const SiteConfigSchema = z.object({
  sections: z.object({
    about: z.boolean(),
    workExperience: z.boolean(),
    talks: z.boolean(),
    writing: z.boolean(),
    socialLinks: z.boolean(),
  }),
  elements: z.object({
    avatar: z.boolean(),
    themeSwitch: z.boolean(),
    header: z.boolean(),
    footer: z.boolean(),
  }),
});

type SiteConfig = z.infer<typeof SiteConfigSchema>;

const defaultConfig: SiteConfig = {
  sections: {
    about: true,
    workExperience: true,
    talks: true,
    writing: true,
    socialLinks: true,
  },
  elements: {
    avatar: true,
    themeSwitch: true,
    footer: true,
    header: true,
  },
};

function deepMerge(target: any, source: any): any {
  // Recursively merge source into target
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key])
    ) {
      if (!target[key] || typeof target[key] !== 'object') {
        target[key] = {};
      }
      deepMerge(target[key], source[key]);
    } else {
      if (target[key] === undefined) {
        target[key] = source[key];
      }
    }
  }
  return target;
}

// Put the default back for each value that isn't valid, so one bad entry
// doesn't throw away the rest of config.yml
function resetInvalidValues(config: any): boolean {
  const result = SiteConfigSchema.safeParse(config);
  if (result.success) return true;

  for (const issue of result.error.issues) {
    const [group, key] = issue.path as [keyof SiteConfig, string];
    const fallback = (defaultConfig[group] as any)?.[key];
    if (issue.path.length !== 2 || typeof fallback !== 'boolean') return false;
    console.warn(
      `config.yml: ${group}.${key} must be true or false, using default (${fallback})`,
    );
    config[group][key] = fallback;
  }
  return SiteConfigSchema.safeParse(config).success;
}

export function getSiteConfig(): SiteConfig {
  const configPath = path.join(process.cwd(), 'config.yml');
  let loadedConfig: any = {};
  try {
    const fileContents = fs.readFileSync(configPath, 'utf8');
    loadedConfig = yaml.load(fileContents);
    if (!loadedConfig || typeof loadedConfig !== 'object') {
      console.warn(
        'config.yml is empty or not a valid YAML object, using defaults',
      );
      return defaultConfig;
    }
    // Merge loaded config with defaults
    const mergedConfig = deepMerge(loadedConfig, defaultConfig);
    if (!resetInvalidValues(mergedConfig)) {
      console.warn(
        'config.yml is malformed or missing required fields, using defaults',
      );
      return defaultConfig;
    }
    return mergedConfig as SiteConfig;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      console.warn('config.yml not found, using defaults');
    } else if (
      error.name === 'YAMLException' ||
      error instanceof yaml.YAMLException
    ) {
      console.warn('config.yml is malformed YAML, using defaults');
    } else {
      console.warn(
        `Error loading config.yml: ${error.message}, using defaults`,
      );
    }
    return defaultConfig;
  }
}
