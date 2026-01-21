import * as path from "path";
import { writeFile } from "fs/promises";
import * as fs from "fs-extra";
import { RuleConfig, RuleProvider, RuleGeneratorOptions, RuleType } from "../types.js";
import { getRulePath, ensureDirectoryExists, getDefaultTargetPath } from "../utils/path.js";
import { saveInternalRule, loadInternalRule, listInternalRules } from "../utils/rule-storage.js";
import { debugLog } from "../utils/debug.js";

export class KiloRuleProvider implements RuleProvider {
  /**
   * Generate kilo rule content with frontmatter
   */
  generateRuleContent(config: RuleConfig, options?: RuleGeneratorOptions): string {
    return config.content;
  }

  /**
   * Saves a rule definition to internal storage for later use.
   * @param config - The rule configuration.
   * @returns Path where the rule definition was saved internally.
   */
  async saveRule(config: RuleConfig): Promise<string> {
    // Use the utility function to save to internal storage
    return saveInternalRule(RuleType.KILO, config);
  }

  /**
   * Loads a rule definition from internal storage.
   * @param name - The name of the rule to load.
   * @returns The RuleConfig if found, otherwise null.
   */
  async loadRule(name: string): Promise<RuleConfig | null> {
    // Use the utility function to load from internal storage
    return loadInternalRule(RuleType.KILO, name);
  }

  /**
   * Lists rule definitions available in internal storage.
   * @returns An array of rule names.
   */
  async listRules(): Promise<string[]> {
    // Use the utility function to list rules from internal storage
    return listInternalRules(RuleType.KILO);
  }

  /**
   * Append a kilo rule to a target file
   */
  async appendRule(name: string, targetPath?: string, isGlobal?: boolean): Promise<boolean> {
    const ruleConfig = await this.loadRule(name);
    if (!ruleConfig) {
      console.error(`Rule "${name}" not found in internal kilo storage.`);
      return false;
    }
    const finalTargetPath = targetPath || getRulePath(RuleType.KILO, name, isGlobal);
    return this.appendFormattedRule(ruleConfig, finalTargetPath, isGlobal);
  }

  /**
   * Formats and applies a rule directly from a RuleConfig object.
   * Creates the .kilo/rules directory if it doesn't exist.
   * Uses slugified rule name for the filename.
   */
  async appendFormattedRule(
    config: RuleConfig,
    targetPath: string,
    isGlobal: boolean = false,
    options?: RuleGeneratorOptions
  ): Promise<boolean> {
    const fullPath = targetPath;
    const dir = path.dirname(fullPath);

    try {
      await ensureDirectoryExists(dir); // Ensure the PARENT directory exists
      const formattedContent = this.generateRuleContent(config, options); // Pass options
      await writeFile(fullPath, formattedContent, "utf-8");
      return true;
    } catch (error) {
      console.error(`Error applying kilo rule "${config.name}" to ${fullPath}:`, error);
      return false;
    }
  }

  /**
   * Removes a rule from kilo configuration
   */
  async removeRule(name: string, targetPath?: string, isGlobal?: boolean): Promise<boolean> {
    try {
      let ruleFilePath: string;

      if (targetPath) {
        // If targetPath is provided, check if it's a full file path or directory
        if (targetPath.endsWith(".md")) {
          // Full file path provided
          ruleFilePath = targetPath;
        } else {
          // Directory path provided
          ruleFilePath = path.join(targetPath, `${name}.md`);
        }
      } else {
        // Use default path
        const finalTargetPath = getDefaultTargetPath(RuleType.KILO, isGlobal);
        ruleFilePath = path.join(finalTargetPath, `${name}.md`);
      }

      if (!(await fs.pathExists(ruleFilePath))) {
        debugLog(`Rule file does not exist: ${ruleFilePath}`, "red");
        return false;
      }

      await fs.remove(ruleFilePath);
      debugLog(`Removed kilo rule file: ${ruleFilePath}`);
      return true;
    } catch (error) {
      debugLog(`Error removing kilo rule "${name}":`, "red", error);
      return false;
    }
  }
}
