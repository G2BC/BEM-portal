import type { AxiosResponse } from "axios";
import { API } from "..";
import { runWithSilencedApiErrors } from "@/api/error-silencer";
import type { ISpecie, SpeciePhoto } from "./types/ISpecie";
import type { IReference } from "../types/IReference";
import type { IPagination } from "../types/IPagination";
import type { ISelect } from "../types/ISelect";
import type { IDistribution } from "../types/IDistribution";
import type { ISelectLocalized } from "../types/ISelectLocalized";
import type { ISpeciesSelect } from "./types/ISpeciesSelect";
import type {
  CreateSpeciesPhotoPayload,
  SpeciesDirectPhotoUploadUrlRequest,
  SpeciesDirectPhotoUploadUrlResponse,
  UpdateSpeciesPhotoPayload,
} from "./types/ISpeciesPhotoManagement";
import type { IObservationList } from "./types/IObservation";
import type { IOccurrencePointDetail, IOccurrencePoints } from "./types/IOccurrencePoints";
import type {
  CleanupTmpUploadsResponse,
  SpeciesChangeRequest,
  SpeciesChangeRequestCreatePayload,
  SpeciesChangeRequestPagination,
  SpeciesChangeRequestReviewPayload,
  SpeciesPhotoUploadUrlRequest,
  SpeciesPhotoUploadUrlResponse,
  SpeciesRequestStatus,
} from "./types/IChangeRequest";

export interface SearchEspeciesProps {
  search?: string;
  bem?: string;
  country?: string;
  distributions?: string;
  conservation?: string;
  page?: number;
  per_page?: number;
  signal?: AbortController["signal"];
  isVisible?: boolean;
}

export type ISearchEspecies = { items: ISpecie[] } & IPagination;

export interface ISpeciesStatistics {
  edible_brazil_species: number;
  observations: number;
  extinction_risk_species: number;
  brazilian_type_species: number;
}

export interface IDashboardSpecies {
  scientific_name: string | null;
  bem: string | null;
  phylum: string | null;
  class_name: string | null;
  order: string | null;
  family: string | null;
  genus: string | null;
  year: number | null;
  authors: string | null;
  type_country: string | null;
  brazilian_type: boolean;
  brazilian_type_synonym: boolean;
  distributions: string[];
  habitats: string[];
}

export interface IDashboardLookup {
  slug: string;
  label_pt: string;
  label_en: string;
}

export interface IDashboardStatistics {
  generated_at: string;
  totals: {
    species: number;
    genera: number;
    families: number;
    brazilian_type_species: number;
    observations: number;
  };
  species: IDashboardSpecies[];
  distributions: IDashboardLookup[];
  habitats: IDashboardLookup[];
}

export const searchEspecies = async ({
  search,
  bem,
  country,
  distributions,
  conservation,
  page,
  per_page,
  signal,
  isVisible,
}: SearchEspeciesProps): Promise<ISearchEspecies> => {
  const resposta: AxiosResponse<ISearchEspecies> = await API.get("/species", {
    params: {
      search,
      bem,
      country,
      distributions,
      conservation,
      page,
      per_page,
      is_visible: isVisible,
    },
    signal,
  });

  return resposta.data;
};

export const fetchSpeciesStatistics = async (
  signal?: AbortController["signal"]
): Promise<ISpeciesStatistics> => {
  const resposta: AxiosResponse<ISpeciesStatistics> = await API.get("/species/statistics", {
    signal,
  });

  return resposta.data;
};

export const fetchDashboardStatistics = async (
  signal?: AbortController["signal"]
): Promise<IDashboardStatistics> => {
  const resposta: AxiosResponse<IDashboardStatistics> = await API.get(
    "/species/dashboard-statistics",
    { signal }
  );

  return resposta.data;
};

export const fetchOccurrencePoints = async (
  signal?: AbortController["signal"]
): Promise<IOccurrencePoints> => {
  const resposta: AxiosResponse<IOccurrencePoints> = await API.get("/species/occurrence-points", {
    signal,
  });

  return resposta.data;
};

/** Popup details of one point; a 404 (point hidden since the list was cached) stays silent. */
export const fetchOccurrencePointDetail = async (
  id: number,
  signal?: AbortController["signal"]
): Promise<IOccurrencePointDetail> =>
  runWithSilencedApiErrors(async () => {
    const resposta: AxiosResponse<IOccurrencePointDetail> = await API.get(
      `/species/occurrence-points/${id}`,
      { signal }
    );
    return resposta.data;
  });

export const selectDistributions = async (signal?: AbortController["signal"]) => {
  const resposta: AxiosResponse<IDistribution[]> = await API.get("/species/options/distributions", {
    signal,
  });
  return resposta.data;
};

export const selectSpeciesCountry = async (search?: string, signal?: AbortController["signal"]) => {
  const resposta: AxiosResponse<ISelect[]> = await API.get("/species/options/countries", {
    params: { search },
    signal,
  });

  return resposta.data;
};

export const selectSpeciesBem = async (search?: string, signal?: AbortController["signal"]) => {
  const resposta: AxiosResponse<ISelect[]> = await API.get("/species/options/bem", {
    params: { search },
    signal,
  });

  return resposta.data;
};

export type SpeciesDomainSelectType =
  | "growth_form"
  | "nutrition_mode"
  | "substrate"
  | "decay_type"
  | "habitat";

export const selectSpeciesDomain = async (
  domain: SpeciesDomainSelectType,
  search?: string,
  signal?: AbortController["signal"]
) => {
  const resposta: AxiosResponse<ISelectLocalized[]> = await API.get("/species/options/domains", {
    params: { domain, search },
    signal,
  });

  return resposta.data;
};

export const selectSpecies = async (params?: {
  search?: string;
  exclude_species_id?: number;
  signal?: AbortController["signal"];
}) => {
  const { search, exclude_species_id, signal } = params ?? {};
  const resposta: AxiosResponse<ISpeciesSelect[]> = await API.get("/species/options/species", {
    params: { search, exclude_species_id },
    signal,
  });

  return resposta.data;
};

export const fetchSpecies = async (
  species?: string,
  signal?: AbortController["signal"]
): Promise<ISpecie> => {
  const resposta: AxiosResponse<ISpecie> = await API.get(`/species/by-name/${species}`, {
    signal,
  });

  return resposta.data;
};

export type CreateSpeciesPayload = UpdateSpeciesPayload &
  Partial<{
    scientific_name: string;
    type_country: string;
    ncbi_taxonomy_id: number;
    inaturalist_taxon_id: number;
    unite_taxon_id: number;
    iucn_redlist: string;
    references_raw: string;
    distribution_regions: string;
  }>;

export const createSpecies = async (payload: CreateSpeciesPayload): Promise<ISpecie> => {
  const response = await API.post<ISpecie>("/admin/species", payload);
  return response.data;
};

export type UpdateSpeciesPayload = Partial<{
  is_visible: boolean;
  is_outdated_mycobank: boolean;
  mycobank_index_fungorum_id: string | null;
  size_cm: number | null;
  season_start_month: number | null;
  season_end_month: number | null;
  growth_forms: number[];
  nutrition_modes: number[];
  substrates: number[];
  habitats: number[];
  similar_species_ids: number[];
  colors_pt: string | null;
  colors: string | null;
  cultivation_pt: string | null;
  cultivation: string | null;
  finding_tips_pt: string | null;
  finding_tips: string | null;
  nearby_trees_pt: string | null;
  nearby_trees: string | null;
  curiosities_pt: string | null;
  curiosities: string | null;
  general_description_pt: string | null;
  general_description: string | null;
  ncbi_taxonomy_id: number | string | null;
  inaturalist_taxon_id: number | string | null;
  unite_taxon_id: number | string | null;
  iucn_redlist: string | null;
  cultivation_possible: boolean | null;
  type_country: string | null;
  distributions: number[];
}>;

export const updateSpecies = async (
  speciesId: number | string,
  payload: UpdateSpeciesPayload
): Promise<void> => {
  await API.patch(`/admin/species/${encodeURIComponent(String(speciesId))}`, payload);
};

export const deleteSpecies = async (speciesId: number | string): Promise<void> => {
  await API.delete(`/admin/species/${encodeURIComponent(String(speciesId))}`);
};

export const generateSpeciesDirectPhotoUploadUrl = async (
  speciesId: number,
  payload: SpeciesDirectPhotoUploadUrlRequest
): Promise<SpeciesDirectPhotoUploadUrlResponse> => {
  const response = await API.post<SpeciesDirectPhotoUploadUrlResponse>(
    `/admin/species/${speciesId}/photo-upload-urls`,
    payload
  );
  return response.data;
};

export const createSpeciesPhoto = async (
  speciesId: number,
  payload: CreateSpeciesPhotoPayload
): Promise<SpeciePhoto> => {
  const response = await API.post<SpeciePhoto>(`/admin/species/${speciesId}/photos`, payload);
  return response.data;
};

export const updateSpeciesPhoto = async (
  speciesId: number,
  photoId: number | string,
  payload: UpdateSpeciesPhotoPayload
): Promise<SpeciePhoto> => {
  const response = await API.patch<SpeciePhoto>(
    `/admin/species/${speciesId}/photos/${encodeURIComponent(String(photoId))}`,
    payload
  );
  return response.data;
};

export const deleteSpeciesPhoto = async (
  speciesId: number,
  photoId: number | string
): Promise<void> => {
  await API.delete(`/admin/species/${speciesId}/photos/${encodeURIComponent(String(photoId))}`);
};

export const fetchSpeciesNcbi = async (
  species?: string,
  signal?: AbortController["signal"]
): Promise<unknown> => {
  return runWithSilencedApiErrors(async () => {
    const response: AxiosResponse<unknown> = await API.get(`/species/by-name/${species}/ncbi`, {
      signal,
      timeout: 45_000,
    });
    return response.data;
  });
};

export const generateSpeciesPhotoUploadUrl = async (
  payload: SpeciesPhotoUploadUrlRequest
): Promise<SpeciesPhotoUploadUrlResponse> => {
  const response = await API.post<SpeciesPhotoUploadUrlResponse>(
    "/species-change-requests/upload-urls",
    payload
  );
  return response.data;
};

export const createSpeciesChangeRequest = async (
  payload: SpeciesChangeRequestCreatePayload
): Promise<SpeciesChangeRequest> => {
  const response = await API.post<SpeciesChangeRequest>("/species-change-requests", payload);
  return response.data;
};

export const listSpeciesChangeRequests = async (params?: {
  status?: SpeciesRequestStatus;
  page?: number;
  per_page?: number;
}): Promise<SpeciesChangeRequestPagination> => {
  const response = await API.get<SpeciesChangeRequestPagination>("/admin/species-change-requests", {
    params,
  });
  return response.data;
};

export const reviewSpeciesChangeRequest = async (
  requestId: string,
  payload: SpeciesChangeRequestReviewPayload
): Promise<SpeciesChangeRequest> => {
  const response = await API.patch<SpeciesChangeRequest>(
    `/admin/species-change-requests/${requestId}/review`,
    payload
  );
  return response.data;
};

export type CreateAndAssociateReferencePayload = {
  apa?: string | null;
  doi?: string | null;
  url?: string | null;
};

export type UpdateReferencePayload = Partial<{
  apa: string | null;
  doi: string | null;
  url: string | null;
}>;

export const searchReferences = async (search?: string, signal?: AbortController["signal"]) => {
  const response = await API.get<IReference[]>("/admin/references/options", {
    params: { search },
    signal,
  });
  return response.data;
};

export const associateExistingReference = async (
  speciesId: number,
  referenceId: number
): Promise<IReference> => {
  const response = await API.post<IReference>(
    `/admin/species/${speciesId}/reference-associations`,
    { reference_id: referenceId }
  );
  return response.data;
};

export const createAndAssociateReference = async (
  speciesId: number,
  payload: CreateAndAssociateReferencePayload
): Promise<IReference> => {
  const response = await API.post<IReference>(`/admin/species/${speciesId}/references`, payload);
  return response.data;
};

export const updateReference = async (
  referenceId: number,
  payload: UpdateReferencePayload
): Promise<IReference> => {
  const response = await API.patch<IReference>(`/admin/references/${referenceId}`, payload);
  return response.data;
};

export const disassociateReference = async (
  speciesId: number,
  referenceId: number
): Promise<void> => {
  await API.delete(`/admin/species/${speciesId}/references/${referenceId}`);
};

export interface OutdatedSpeciesItem {
  id: number;
  scientific_name: string;
  mycobank_index_fungorum_id: string | null;
}

export type IOutdatedSpecies = { items: OutdatedSpeciesItem[] } & IPagination;

export const listOutdatedSpecies = async (params?: {
  page?: number;
  per_page?: number;
  signal?: AbortController["signal"];
}): Promise<IOutdatedSpecies> => {
  const { page, per_page, signal } = params ?? {};
  const response: AxiosResponse<IOutdatedSpecies> = await API.get("/admin/species/outdated", {
    params: { page, per_page },
    signal,
  });
  return response.data;
};

export const fetchSpeciesObservations = async (
  speciesId: number,
  signal?: AbortController["signal"]
): Promise<IObservationList> => {
  const response = await API.get<IObservationList>(`/species/${speciesId}/observations`, {
    signal,
  });
  return response.data;
};

export const cleanupTmpSpeciesUploads = async (params?: {
  retention_days?: number;
  dry_run?: boolean;
}): Promise<CleanupTmpUploadsResponse> => {
  const response = await API.post<CleanupTmpUploadsResponse>(
    "/admin/species-change-requests/temp-uploads/cleanup",
    null,
    {
      params,
    }
  );
  return response.data;
};
