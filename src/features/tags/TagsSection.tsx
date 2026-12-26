import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { IconButton } from '@/ui/IconButton';
import { SectionHeader } from '@/ui/SectionHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { TagChips } from './TagChips';
import {
  MAX_TAGS,
  MAX_TAG_LENGTH,
  MIN_SUGGEST_CHARS,
  normalizeTag,
  suggestTags,
  tagProblem,
  type TagSuggestion,
} from './tagLogic';
import {
  addBusinessTag,
  loadBusinessTags,
  loadTagCatalog,
  removeBusinessTag,
  type BusinessTag,
} from './tagsApi';

type EditorProps = {
  saved: BusinessTag[];
  catalog: string[];
  busy: boolean;
  onAccept: (names: string[]) => void;
  onCancel: () => void;
};

/** The tag with the typed letters in bold and underlined (not just a color, so it reads for everyone). */
function HighlightedTag({ suggestion }: { suggestion: TagSuggestion }) {
  return (
    <Text className="font-body text-small text-ink">
      {'+ '}
      {[...suggestion.name].map((char, index) =>
        suggestion.matched.includes(index) ? (
          <Text key={index} className="font-bodyStrong underline">
            {char}
          </Text>
        ) : (
          char
        ),
      )}
    </Text>
  );
}

/** The modal: chips with a remove button, a field to add one, and tags other shops already use. */
function TagsEditor({ saved, catalog, busy, onAccept, onCancel }: EditorProps) {
  const [names, setNames] = useState(saved.map((tag) => tag.name));
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();

  function add(raw: string) {
    const problem = tagProblem(raw, names);
    setError(problem ?? undefined);
    if (problem) return;
    setNames([...names, normalizeTag(raw)]);
    setText('');
  }

  const suggestions = suggestTags(catalog, names, text);
  const dirty = names.join('|') !== saved.map((tag) => tag.name).join('|');

  return (
    <EditModal
      title="Etiquetas"
      busy={busy}
      dirty={dirty}
      onAccept={() => onAccept(names)}
      onCancel={onCancel}
    >
      <Text className="font-body text-small text-inkSoft">
        {`Palabras que ayudan a encontrarte (hasta ${MAX_TAGS}). Se ven en tu página y sirven para filtrar.`}
      </Text>
      <View className="gap-2">
        {names.map((name) => (
          <View
            key={name}
            className="flex-row items-center justify-between rounded-card border border-hairline bg-sunken pl-4"
          >
            <Text className="shrink font-body text-body text-ink">{name}</Text>
            <IconButton
              icon="close"
              label={`Quitar la etiqueta ${name}`}
              onPress={() => setNames(names.filter((other) => other !== name))}
            />
          </View>
        ))}
      </View>
      <TextField
        label="Nueva etiqueta"
        hint={`Ej. alfarería, torno, niños. Con ${MIN_SUGGEST_CHARS} letras te sugerimos las que ya existen.`}
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError(undefined);
        }}
        maxLength={MAX_TAG_LENGTH + 10}
        error={error}
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => add(text)}
      />
      <Button label="Agregar" variant="secondary" onPress={() => add(text)} />
      {suggestions.length > 0 ? (
        <View className="gap-2">
          <Text className="font-bodyStrong text-small text-ink">Otros comercios usan</Text>
          <View className="flex-row flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion.name}
                accessibilityRole="button"
                accessibilityLabel={`Agregar la etiqueta ${suggestion.name}`}
                onPress={() => add(suggestion.name)}
                className="min-h-touch items-center justify-center rounded-pill border-2 border-outline bg-surface px-4"
              >
                <HighlightedTag suggestion={suggestion} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </EditModal>
  );
}

/** "Etiquetas" in Mi comercio: read-only chips and a pencil that opens the editor. */
export function TagsSection({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const [tags, setTags] = useState<BusinessTag[] | null>(null);
  const [catalog, setCatalog] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadBusinessTags(getSupabase(), businessId)
      .then((loaded) => {
        if (!cancelled) setTags(loaded);
      })
      .catch((error: unknown) => {
        console.error('No se pudieron leer las etiquetas', error);
        if (!cancelled) showToast('No pudimos cargar las etiquetas.', 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, showToast]);

  async function open() {
    setEditing(true);
    try {
      const all = await loadTagCatalog(getSupabase());
      setCatalog(all.map((tag) => tag.name));
    } catch (error) {
      // The suggestions are a convenience: the editor works without them.
      console.error('No se pudieron leer las etiquetas de otros comercios', error);
    }
  }

  async function save(names: string[]) {
    if (!tags) return;
    setBusy(true);
    try {
      const client = getSupabase();
      for (const tag of tags.filter((tag) => !names.includes(tag.name))) {
        await removeBusinessTag(client, tag.id);
      }
      for (const name of names.filter((name) => !tags.some((tag) => tag.name === name))) {
        await addBusinessTag(client, businessId, name);
      }
      setTags(await loadBusinessTags(client, businessId));
      setEditing(false);
      showToast('Guardamos las etiquetas.', 'success');
    } catch (error) {
      console.error('No se pudieron guardar las etiquetas', error);
      showToast('No pudimos guardar las etiquetas. Probá de nuevo.', 'error');
      // Some changes may have gone through: show what is really saved.
      setTags(await loadBusinessTags(getSupabase(), businessId).catch(() => tags));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Etiquetas"
        editLabel="Editar las etiquetas del comercio"
        onEdit={() => void open()}
      />
      {tags && tags.length > 0 ? (
        <TagChips tags={tags.map((tag) => tag.name)} />
      ) : (
        <Text className="font-body text-small text-inkSoft">
          {tags ? 'Todavía no tenés etiquetas.' : 'Cargando…'}
        </Text>
      )}
      {editing && tags ? (
        <TagsEditor
          saved={tags}
          catalog={catalog}
          busy={busy}
          onAccept={(names) => void save(names)}
          onCancel={() => setEditing(false)}
        />
      ) : null}
    </Card>
  );
}
