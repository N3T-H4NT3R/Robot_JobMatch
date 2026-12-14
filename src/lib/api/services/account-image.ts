import { organizationApi } from "./organization";
import { professionalsService } from "./professionals";
import { BackendApiError } from "./backend-request";
import { resolveMediaUrl } from "./media-url";

export type AccountImageRole = "candidate" | "employer";

export async function getAccountImage(role: AccountImageRole): Promise<string> {
  if (role === "candidate") {
    try {
      return resolveMediaUrl((await professionalsService.myProfile()).profile_picture ?? "");
    } catch (error) {
      // A new candidate has no profile image until they complete onboarding.
      if (error instanceof BackendApiError && /must create your professional profile first/i.test(error.message)) {
        return "";
      }
      throw error;
    }
  }
  return resolveMediaUrl((await organizationApi.getMine()).organazation_logo ?? "");
}

export async function updateAccountImage(role: AccountImageRole, file: File): Promise<string> {
  if (role === "candidate") {
    return resolveMediaUrl((await professionalsService.patchMyProfile({ profile_picture: file })).profile_picture ?? "");
  }

  const formData = new FormData();
  formData.append("organazation_logo", file);
  return resolveMediaUrl((await organizationApi.updateMine(formData)).organazation_logo ?? "");
}
