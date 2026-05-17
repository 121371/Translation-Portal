import { useQuery } from '@tanstack/react-query';
import { fetchTranslations } from '../api/translationsApi';

export const useTranslations = () => {
  return useQuery({
    queryKey: ['translations'],
    queryFn: fetchTranslations,
    staleTime: 1000 * 60 * 5,
  });
};