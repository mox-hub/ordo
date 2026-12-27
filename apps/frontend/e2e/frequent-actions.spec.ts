import {test,expect,type Page} from '@playwright/test'

const command = (p:Page) => p.getByRole('combobox',{name:'命令',exact:true})
async function home(page:Page){
  await page.goto('/app/projects')
  await expect(page.locator('[data-dock-root]')).toHaveCount(1)
}

test('HF01 Dock 焦点、方向键、账号弹窗、未读和主题入口',async({page})=>{
  await home(page)
  const dock=page.getByRole('toolbar',{name:'快捷操作'})
  const create=dock.getByTestId('dock-item-create')
  await create.focus()
  await page.mouse.move(10,10)
  await expect(dock).toHaveAttribute('data-dock-visible','true')
  await page.keyboard.press('End')
  await expect(dock.getByTestId('dock-item-theme')).toBeFocused()
  await page.keyboard.press('Home')
  const menu=dock.getByRole('button',{name:'账号与工作区菜单'})
  await expect(menu).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('工作区切换')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(create).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(command(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dock.getByTestId('dock-item-search')).toBeFocused()
  await expect(dock).toHaveAttribute('data-dock-visible','true')
  await dock.getByTestId('dock-item-notifications').click()
  await expect(page).toHaveURL(/\/app\/notifications$/)
})

test('HF02 Command 搜索、切组、输入法选字、清空和关闭后重开',async({page})=>{
  await home(page)
  await page.keyboard.press('Control+k')
  const field=command(page)
  await expect(field).toBeFocused()
  const selected=page.locator('.ui-cmc__item[aria-selected="true"]')
  await expect(selected).toContainText('项目')
  await page.keyboard.press('Tab')
  await expect(selected).toContainText('验收')
  await field.dispatchEvent('keydown',{key:'Enter',code:'Enter',isComposing:true,bubbles:true})
  await expect(field).toBeFocused()
  await field.fill('搜索')
  await page.locator('.ui-cmc__item').filter({hasText:'搜索'}).first().click()
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await field.fill('Dock')
  await page.keyboard.press('Escape')
  await expect(field).toHaveValue('')
  await field.fill('Ordo-No-Late-Replay')
  await page.keyboard.press('Control+k')
  await expect(field).toBeHidden()
  await page.keyboard.press('Control+k')
  await expect(field).toHaveValue('')
  await page.waitForTimeout(380)
  await expect(selected).toContainText('项目')
  await page.keyboard.press('Control+2')
  await expect(page).toHaveURL(/\/app\/projects\/dashboard$/)
})

test('HF03 Command 新词不复用旧命中，失败可重试，无匹配反馈',async({page})=>{
  let count=0
  await page.route('**/_api/search?*',route=>{
    const q=new URL(route.request().url()).searchParams.get('q')
    if(q==='xyz-miss' && ++count===1)return route.fulfill({status:503,json:{message:'offline'}})
    const items=q==='xyz-1'?[{id:'one',type:'task',title:'旧的搜索结果',subtitle:'ORD-11',path:'/app/issues/one'}]:[]
    return route.fulfill({json:{status:200,success:true,data:{items,total:items.length}}})
  })
  await home(page)
  await page.keyboard.press('Control+Shift+f')
  const input=command(page)
  await input.fill('xyz-1')
  const row=page.getByRole('option').filter({hasText:'旧的搜索结果'})
  await expect(row).toBeVisible()
  await input.fill('xyz-miss')
  await expect(row).toHaveCount(0)
  await expect(page.getByTestId('palette-entity-searching')).toBeVisible()
  await page.locator('.command-status').getByRole('button',{name:'重试'}).click()
  await expect(page.getByTestId('palette-zero-hits')).toContainText('xyz-miss')
  expect(count).toBe(2)
})

test('HF04 调整 Dock 顺序与显隐、试用搜索、改键和刷新',async({page})=>{
  await page.goto('/app/settings/dock')
  await page.getByTestId('dock-move-up-search').click()
  await expect(page.locator('[data-testid^=dock-item-]').first()).toHaveAttribute('data-testid','dock-item-search')
  await page.getByTestId('dock-visible-notifications').click()
  await expect(page.getByTestId('dock-item-notifications')).toHaveCount(0)
  await page.getByTestId('dock-always-visible').click()
  await page.getByTestId('dock-item-search').click()
  await expect(command(page)).toBeFocused()
  await command(page).fill('快捷键')
  await page.getByRole('option').filter({hasText:'快捷键'}).first().click()
  await expect(page).toHaveURL(/\/app\/settings\/shortcuts$/)
  await page.getByTestId('shortcut-modify-command-palette').click()
  await page.keyboard.press('Control+j')
  await expect(page.getByTestId('shortcut-recording-command-palette')).toHaveCount(0)
  await home(page)
  await expect(page.locator('[data-dock-root]')).toHaveAttribute('data-dock-visible','true')
  await expect(page.getByTestId('dock-item-notifications')).toHaveCount(0)
  await expect(page.getByTestId('dock-item-search')).toContainText('Ctrl J')
  await page.keyboard.press('Control+k')
  await expect(command(page)).toHaveCount(0)
  await page.keyboard.press('Control+j')
  await expect(command(page)).toBeFocused()
})

test('HF05 快捷新建 N、焦点、草稿与验收模板去重',async({page})=>{
  await home(page)
  await page.keyboard.press('n')
  const dialog=page.locator('dialog.quick-create[open]')
  const title=dialog.getByPlaceholder('任务标题')
  await expect(title).toBeFocused()
  await title.fill('回归样例')
  await title.press('n')
  await expect(title).toHaveValue('回归样例n')
  await dialog.getByRole('button',{name:'套用模板'}).click()
  await dialog.getByRole('button',{name:'套用模板'}).click()
  await expect(dialog.getByText('0/3')).toBeVisible()
  await page.keyboard.press('Control+2')
  await expect(dialog.locator('textarea').first()).toBeFocused()
  await page.keyboard.press('Control+1')
  await expect(title).toHaveValue('回归样例n')
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'继续编辑'}).click()
  await expect(title).toHaveValue('回归样例n')
  await dialog.getByRole('button',{name:'取消',exact:true}).click()
  await page.getByRole('button',{name:'放弃并关闭'}).click()
  await expect(dialog).toBeHidden()
})

test('HF06 深色触屏下的 Dock 与窄屏创建弹窗',async({browser,baseURL,storageState})=>{
  const context=await browser.newContext({baseURL,storageState,locale:'zh-CN',viewport:{width:375,height:780},hasTouch:true,isMobile:true,colorScheme:'dark',reducedMotion:'reduce'})
  try{
    const page=await context.newPage()
    await home(page)
    await expect(page.locator('[data-dock-root]')).toHaveAttribute('data-dock-visible','true')
    await page.getByTestId('dock-item-create').tap()
    const modal=page.locator('dialog.quick-create[open]')
    await expect(modal.getByPlaceholder('任务标题')).toBeFocused()
    expect(await modal.locator('.ui-dlgc__body').evaluate(e=>e.scrollWidth-e.clientWidth)).toBe(0)
    await modal.getByRole('button',{name:'取消',exact:true}).tap()
    await page.getByTestId('dock-item-search').tap()
    await expect(command(page)).toBeVisible()
    await expect(page.locator('.ui-cmc__foot')).toBeHidden()
  } finally {await context.close()}
})

test('HF07 普通账号访问管理页回到工作台，桌面初始化在浏览器回到登录',async({page})=>{
  const adminRequests:string[]=[]
  page.on('request',r=>{if(r.url().includes('/_api/admin/'))adminRequests.push(r.url())})
  await page.goto('/app/admin')
  await expect(page).toHaveURL(/\/app\/?$/)
  await expect(page.locator('a[href="/app/admin"]')).toHaveCount(0)
  expect(adminRequests).toEqual([])
  await page.goto('/desktop/init')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('#username')).toBeVisible()
})

test('HF08 管理页只读角色夹具与账号名单，不给实际账号提权',async({page:p})=>{
  await p.route('**/_api/auth/me',async route=>{
    const response=await route.fetch(),body=await response.json()
    const me=body.data??body
    me.roles=[...(me.roles??[]),{id:'demo-role',scopeType:'global',role:'admin'}]
    await route.fulfill({response,json:body})
  })
  await p.route('**/_api/admin/**',route=>{
    if(route.request().method()!=='GET')return route.abort()
    const data=route.request().url().includes('/users')?['林安','林晓','周念','孟春','向阳'].map((displayName,i)=>({
      id:'sample-'+i,username:['lin','xiao','zhou','meng','xiang'][i],displayName,email:null,avatarUrl:null,
      isActive:i!==4,createdAt:'2026-12-09T08:00:00Z',roles:[{id:'role-'+i,role:i===0?'admin':'member'}],
      memberId:null,memberStatus:null,memberShortId:null
    })):[]
    return route.fulfill({json:{success:true,status:200,data}})
  })
  await p.goto('/app/admin')
  await expect(p.locator('[data-ai-page="admin.admin"]')).toBeVisible()
  await expect(p.getByText('@xiang',{exact:true})).toBeVisible()
  await expect(p.getByRole('button',{name:'创建成员账号'})).toBeVisible()
})

test('HF09 邀请过期禁止加入，欢迎页支持直访',async({page})=>{
  await page.route('**/_api/invites/test-expired',route=>route.fulfill({json:{success:true,status:200,data:{
    teamName:'交付组',inviterName:'林安',role:'member',email:'',status:'expired'
  }}}))
  await page.goto('/invite/test-expired')
  await expect(page.getByText('交付组',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/接受邀请/})).toHaveCount(0)
  await page.goto('/welcome')
  await expect(page.locator('.ui-obw-title')).toBeVisible()
  await expect(page.locator('a[href="/app/help"]')).toBeVisible()
})
