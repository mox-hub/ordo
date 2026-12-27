/** 裁剪版文档以 Git 为准。旧入口应落到可用页面，禁止加载退役模块。 */
import {test,expect} from '@playwright/test'

const redirects = [
  ['C01 文档目录', 'documents', 'projects'],
  ['C02 文档新建', 'documents/new', 'projects'],
  ['C03 文档详情', 'documents/legacy', 'projects'],
  ['C04 文档编辑', 'documents/legacy/edit', 'projects'],
  ['C05 工作流', 'workflows/legacy', 'projects'],
  ['C06 需求入口', 'intake', 'projects'],
  ['C07 创建 AI 成员', 'members/create/ai', 'members'],
  ['C08 办公室', 'office', ''],
  ['C09 AI 管理', 'ai/management', 'settings/mcp'],
] as const

for(const [label,path,target] of redirects){
  test(label+' 旧书签可用',async({page})=>{
    const obsolete:string[]=[]
    page.on('request',r=>{if(/\/_api\/(documents|workflows)([/?]|$)/.test(r.url()))obsolete.push(r.url())})
    await page.goto('/app/'+path)
    await expect(page).toHaveURL(new RegExp('/app'+(target?'/'+target:'')+'/?$'))
    await expect(page.locator('main').first()).toBeVisible()
    await expect(page.locator('a[href^="/app/documents"],a[href^="/app/workflows"]')).toHaveCount(0)
    expect(obsolete).toEqual([])
  })
}
