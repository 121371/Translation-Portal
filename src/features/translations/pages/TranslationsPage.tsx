import TranslationTable from '../table/TranslationTable';
import { useTranslations } from '../hooks/useTranslations';

export default function TranslationsPage() {
  const { data, isLoading } = useTranslations();

  if (isLoading) {
    return <div className="p-6">Loading translations...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Translation Portal</h1>
        <p className="text-gray-500 mt-2">
          Manage multilingual labels across applications.
        </p>
      </div>

      {data && <TranslationTable data={data} />}
    </div>
  );
}