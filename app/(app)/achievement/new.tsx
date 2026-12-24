import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Editor, Field, WithMe } from '@/components/feature/create/Editor';
import { SportPicker } from '@/components/feature/create/SportPicker';
import { usePublish } from '@/components/feature/create/use-publish';
import { AchievementArt } from '@/components/feature/post/AchievementArt';
import { Chip, TextField } from '@/components/ui';
import { usePublishPost } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import type { UserView } from '@/services';
import { radius, space } from '@/theme';

const t = copy.achievementForm;

export default function AchievementNewScreen() {
  return (
    <WithMe name="achievement-new" title={t.title}>
      {(me) => <Form me={me} />}
    </WithMe>
  );
}

function Form({ me }: { me: UserView }) {
  const publish = usePublish();
  const { mutateAsync: save, isPending } = usePublishPost();
  const [sport, setSport] = useState(me.sports[0]);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const name = title.trim();
  return (
    <Editor
      name="achievement-new"
      title={t.title}
      dirty={Boolean(name || text.trim())}
      canPublish={name.length > 0}
      publishing={isPending}
      onPublish={() =>
        void publish(
          () => save({ type: 'achievement', sport, title: name, text: text.trim() || undefined }),
          t.published,
        )
      }
    >
      <View style={styles.preview} accessible accessibilityLabel={`${t.preview}. ${name}`}>
        <AchievementArt title={name || t.ideas[0]} />
      </View>
      <View style={styles.name}>
        <TextField
          label={t.name}
          placeholder={t.placeholder}
          value={title}
          maxLength={70}
          testID="achievement-title"
          onChangeText={setTitle}
        />
        <View style={styles.ideas} accessibilityLabel={t.ideasLabel}>
          {t.ideas.map((idea) => (
            <Chip
              key={idea}
              label={idea}
              selected={title === idea}
              onPress={() => setTitle(idea)}
            />
          ))}
        </View>
      </View>
      <Field label={copy.editor.sport}>
        <SportPicker value={sport} mine={me.sports} onChange={setSport} />
      </Field>
      <TextField
        multiline
        label={t.text}
        placeholder={t.textPlaceholder}
        value={text}
        maxLength={500}
        testID="achievement-text"
        onChangeText={setText}
      />
    </Editor>
  );
}

const styles = StyleSheet.create({
  preview: { borderRadius: radius.card, overflow: 'hidden' },
  name: { gap: space.md },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
