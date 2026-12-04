import type {
  SuggestionCategory,
  SuggestionStatus,
} from '@server/constants/suggestion';
import type Suggestion from '@server/entity/Suggestion';
import type { PaginatedResponse } from './common';

export interface SuggestionResultsResponse extends PaginatedResponse {
  results: SuggestionResponse[];
}

export interface SuggestionResponse extends Pick<
  Suggestion,
  | 'id'
  | 'category'
  | 'status'
  | 'message'
  | 'pageUrl'
  | 'createdAt'
  | 'updatedAt'
> {
  createdBy: { displayName: string } | null;
  modifiedBy: { displayName: string } | null;
}

export interface SuggestionRequestBody {
  category: SuggestionCategory;
  message: string;
  pageUrl?: string;
}

export interface SuggestionStatusRequestBody {
  status: SuggestionStatus;
}
