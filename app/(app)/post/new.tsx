import { useState } from 'react';

import { Editor, Field, WithMe } from '@/components/feature/create/Editor';
import { PhotoPicker } from '@/components/feature/create/PhotoPicker';
import { SportPicker } from '@/components/feature/create/SportPicker';
import { usePublish } from '@/components/feature/create/use-publish';
import { TextField } from '@/components/ui';
import { usePublishPost } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import type { UserView } from '@/services';

const t = copy.postForm;

export default function PostNewScreen() {
  return (
    <WithMe name="post-new" title={t.title}>
      {(me) => <Form me={me} />}
    </WithMe>
  );
}

function Form({ me }: { me: UserView }) {
  const publish = usePublish();
  const { mutateAsync: save, isPending } = usePublishPost();
  const [sport, setSport] = useState(me.sports[0]);
  const [text, setText] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const isReal = useIsReal();
  const hasContent = text.trim().length > 0 || images.length > 0;
  return (
    <Editor
      name="post-new"
      title={t.title}
      dirty={hasContent}
      canPublish={hasContent && !sending}
      publishing={isPending}
      onPublish={() =>
        void publish(
          () => save({ type: 'photo', sport, images, text: text.trim() || undefined }),
          t.published,
        )
      }
    >
      <TextField
        multiline
        autoFocus
        label={t.text}
        placeholder={t.placeholder}
        value={text}
        maxLength={500}
        testID="post-text"
        onChangeText={setText}
      />
      <Field label={copy.editor.sport}>
        <SportPicker
          value={sport}
          mine={me.sports}
          onChange={(next) => {
            setSport(next);
            // The camera roll of the demo is of one sport.
            if (next !== sport && !isReal) setImages([]);
          }}
        />
      </Field>
      <PhotoPicker sport={sport} value={images} onChange={setImages} onBusy={setSending} />
    </Editor>
  );
}
