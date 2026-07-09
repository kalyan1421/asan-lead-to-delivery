import { LeadDetailPage } from './lead-detail';

// Static export can't pre-render every lead id, so we ship one shell and let
// the client read the real id from the URL (see Firebase Hosting rewrites in
// firebase.json, which route any /leads/<id> request to this shell).
export function generateStaticParams() {
  return [{ id: 'placeholder' }];
}

export default function Page() {
  return <LeadDetailPage />;
}
