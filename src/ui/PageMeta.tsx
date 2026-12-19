import Head from 'expo-router/head';

import pageMeta from '@/config/pageMeta.json';

type PageMetaProps =
  | { path: keyof typeof pageMeta; title?: undefined; description?: undefined }
  | { path?: undefined; title: string; description: string };

/**
 * Web only (no effect on native): the tab title, search result and link preview text of a screen.
 * Fixed public pages pass their `path` (the text lives in config/pageMeta.json, which the build
 * also uses for the static HTML); screens that load data pass their own `title` and `description`.
 */
export function PageMeta(props: PageMetaProps) {
  const { title, description } = props.path ? pageMeta[props.path] : props;
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
    </Head>
  );
}
