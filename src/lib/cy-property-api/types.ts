import type { Property } from "../../types/database";
import type { CreatePropertyInput, UpdatePropertyInput } from "./schema";

export interface DuplicateCandidate {
  property_number: string;
  title: string;
  floor: string | null;
  deposit: number | null;
  monthly_rent: number | null;
  is_published: boolean;
  created_at: string;
}

export interface PropertyRepository {
  findDuplicates(
    address: string,
    floor: string | null,
    deposit: number | null,
    monthlyRent: number | null,
  ): Promise<DuplicateCandidate[]>;
  findByIdentifier(identifier: string): Promise<Property | null>;
  search(query: string, limit: number, offset: number): Promise<Property[]>;
  existsByPropertyNumber(propertyNumber: string): Promise<boolean>;
  create(input: CreatePropertyInput): Promise<Property>;
  update(
    identifier: string,
    input: UpdatePropertyInput,
  ): Promise<Property | null>;
  setPublished(identifier: string, isPublished: boolean): Promise<Property | null>;
}

export class PropertyStoreError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}
