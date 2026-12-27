import {test,expect} from '@playwright/test'

// 本套只使用受控响应，绝不调用实际 Git 或发布端点。服务端独立工作区另有 release-pipeline 全链测试。
for (const failed of [true,false]) {
  test('RL0'+(failed?'1 失败后保留原因并可重开':'2 审批与手动发布、部署登记三步分离'),async({page})=>{
    const item={id:'release-test',projectId:'project-test',version:'3.0.1',name:'回归发布',status:'approved',createdAt:'2026-12-17T12:00:00Z',updatedAt:'2026-12-17T12:00:00Z',scope:{issueIds:[]},platforms:['web'],failureReason:'',deployedAt:''}
    const calls:string[]=[]
    await page.route('**/_api/releases**',async route=>{
      const req=route.request()
      const path=new URL(req.url()).pathname
      if(req.method()==='POST'){
        const action=path.split('/').at(-1)!
        calls.push(action)
        if(action==='publish'){item.status=failed?'failed':'released';if(failed)item.failureReason='版本标签冲突'}
        else if(action==='deploy')item.deployedAt='2026-12-18T10:00:00Z'
        else if(action==='reopen'){item.status='draft';item.failureReason=''}
      }
      return route.fulfill({json:{status:200,success:true,data:path.endsWith('/releases')?[item]:item}})
    })
    await page.goto('/app/releases/release-test')
    const publish=page.getByRole('button',{name:'立即发布'})
    await expect(publish).toBeVisible()
    expect(calls).toEqual([])
    await publish.click()
    await expect(page.getByRole('dialog')).toContainText('3.0.1')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(calls).toEqual([])
    await publish.click()
    await page.locator('[data-ai-action="release.confirm.publish"]').click()
    if(failed){
      await expect(page.locator('.release-copy')).toContainText('版本标签冲突')
      await expect(page.getByText('发布已执行')).toHaveCount(0)
      await expect(page.getByTestId('release-mark-deployed')).toHaveCount(0)
      await page.getByRole('button',{name:'重开草案'}).click()
      await expect(page.locator('.release-actions')).toContainText('提交门禁')
      expect(calls).toEqual(['publish','reopen'])
    }else{
      await expect(page.getByTestId('release-mark-deployed')).toBeVisible()
      expect(calls).toEqual(['publish'])
      await page.getByTestId('release-mark-deployed').click()
      await page.getByRole('button',{name:'确认已部署'}).click()
      await expect(page.locator('.release-copy')).toContainText('部署记录')
      expect(calls).toEqual(['publish','deploy'])
    }
  })
}
