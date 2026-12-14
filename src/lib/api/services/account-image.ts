import { organizationApi } from "./organization";
import { professionalsService } from "./professionals";
import { BackendApiError } from "./backend-request";

export type AccountImageRole = "candidate" | "employer";

function resolveImageUrl(value: string): string {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;

  const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
  const apiOrigin = new URL(apiBaseUrl).origin;
  return new URL(value.replace(/^\/?/, "/"), apiOrigin).toString();
}

export async function getAccountImage(role: AccountImageRole): Promise<string> {
  if (role === "candidate") {
    try {
      return resolveImageUrl((await professionalsService.myProfile()).profile_picture ?? "");
    } catch (error) {
      // A new candidate has no profile image until they complete onboarding.
      if (error instanceof BackendApiError && /must create your professional profile first/i.test(error.message)) {
        return "";
      }
      throw error;
    }
  }
  return resolveImageUrl((await organizationApi.getMine()).organazation_logo ?? "");
}

export async function updateAccountImage(role: AccountImageRole, file: File): Promise<string> {
  if (role === "candidate") {
    return (await professionalsService.patchMyProfile({ profile_picture: file })).profile_picture ?? "";
  }

  const formData = new FormData();
  formData.append("organazation_logo", file);
  return resolveImageUrl((await organizationApi.updateMine(formData)).organazation_logo ?? "");
}
