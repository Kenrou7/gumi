import { Redirect } from 'expo-router';

import { ComponentGallery } from '@/features/dev/ComponentGallery';

/** Component gallery: only reachable in development builds. */
export default function ComponentGalleryRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }
  return <ComponentGallery />;
}
