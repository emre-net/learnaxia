import { CATEGORIES } from "@learnaxia/shared";

/**
 * Validates that PUBLIC modules and collections specify a valid predefined
 * category and matching subCategory from @learnaxia/shared (Rule 5 & Rule 6).
 */
export function assertPublicCategoryValid(
    visibility: string | undefined | null,
    category: string | undefined | null,
    subCategory: string | undefined | null
): void {
    if (visibility !== "PUBLIC") return;

    if (!category || !CATEGORIES[category]) {
        throw new Error("BadRequest: Herkese açık içerikler için geçerli bir ana kategori seçimi zorunludur.");
    }

    if (!subCategory || !CATEGORIES[category].includes(subCategory)) {
        throw new Error("BadRequest: Seçilen kategoriye uygun geçerli bir alt kategori seçimi zorunludur.");
    }
}
