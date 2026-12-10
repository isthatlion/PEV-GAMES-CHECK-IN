import { Button, Card, H2, P, Screen } from './ui';

export function NotFound() {
  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: 8 }}>
        <H2>Not found</H2>
        <P muted>That person may have been deleted.</P>
        <Button title="Back to people" href="/people" />
      </Card>
    </Screen>
  );
}
