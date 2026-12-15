/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Set when a page is rendered inside the /editor */
    edit?: import('./lib/edit').EditState & {
      page: string;
      shas: Record<string, string | null>;
      deletes: string[];
      projects: { slug: string; title: string }[];
    };
  }
}
