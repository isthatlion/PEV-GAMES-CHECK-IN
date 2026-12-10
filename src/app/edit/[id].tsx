import { useLocalSearchParams } from 'expo-router';
import { PersonForm } from '@/components/PersonForm';
import { NotFound } from '@/components/NotFound';
import { goBack, Screen, toast } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Edit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = useStore().get(id);
  if (!p) return <NotFound />;
  return (
    <Screen>
      <PersonForm
        key={p.id}
        existing={p}
        onSaved={() => {
          toast('Saved');
          goBack({ pathname: '/person/[id]', params: { id } });
        }}
        onCancel={() => goBack({ pathname: '/person/[id]', params: { id } })}
      />
    </Screen>
  );
}
