import { router } from 'expo-router';
import { PersonForm } from '@/components/PersonForm';
import { Screen, toast } from '@/components/ui';

export default function Register() {
  return (
    <Screen>
      <PersonForm
        onSaved={(id) => {
          toast('Registered');
          router.push({ pathname: '/person/[id]', params: { id } });
        }}
        onCancel={() => router.navigate('/')}
      />
    </Screen>
  );
}
