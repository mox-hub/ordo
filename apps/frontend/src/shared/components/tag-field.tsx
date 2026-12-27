import { useTranslation } from 'react-i18next';
import { TagInput, type TagInputProps } from '@/components/aui/tag-input';

/** 共享标签的本地化。字段所属表单负责把数组映射到各自的提交格式。 */
export function TagField(props: Omit<TagInputProps, 'messages'>) {
  const { t } = useTranslation();
  return (
    <TagInput
      placeholder={t('tablePilot.tagsPrompt')}
      {...props}
      messages={{
        more: t('tablePilot.tagsMore'),
        remove: (tag) => t('tablePilot.remove', { name: tag }),
        removed: (tag) => t('tablePilot.removed', { name: tag }),
        added: (count) => t('tablePilot.tagsAdded', { count }),
      }}
    />
  );
}
