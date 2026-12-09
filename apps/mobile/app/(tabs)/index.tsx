// "/" → Feed. The v2 Explore screen that lived here moved to search.tsx (owned by mobile-screens-b).
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/feed" />;
}
