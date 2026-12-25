import { useEffect, useState } from 'react';

import { Button } from '@/components/aui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TextField as Input } from '@/components/aui/text-field';
import { toast } from '@/components/aui/toaster';
import { updateTeam } from '../api/team-member-api';
import type { Team } from '../types';

/**
 * 团队标签编辑。原与「团队提示词」同处一个分页（TeamPromptSection）；团队提示词随派发链
 * 退役后（ADR-023），标签编辑独立成节保活——标签与派发无关，是团队自身的归类信息。
 */
export function TeamTagsSection({ team }: { team: Team }) {
  const [tagsInput, setTagsInput] = useState((team.tags ?? []).join(', '));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTagsInput((team.tags ?? []).join(', '));
  }, [team.id, team.tags]);

  const save = async () => {
    setSaving(true);
    try {
      await updateTeam(team.id, {
        tags: tagsInput
          ? tagsInput.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
      });
      toast.success('团队标签已保存');
    } catch (err) {
      console.error(err);
      toast.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">团队标签</CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-3">
        <div className="space-y-1.5">
          <p className="text-xs font-medium">团队标签（逗号分隔）</p>
          <Input
            aria-label="团队标签"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="如: 平台组, 核心"
          />
        </div>
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? '保存中…' : '保存'}
        </Button>
      </CardContent>
    </Card>
  );
}
