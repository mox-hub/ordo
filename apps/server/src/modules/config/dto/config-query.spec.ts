import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { GetConfigQueryDto } from './config.dto';

describe('配置查询 keys', () => {
  it.each([['task.shortIdPrefix'], ['a', 'b']])(
    '兼容一项与多项查询 %s',
    (...args) => {
      const keys = args.length === 1 ? args[0] : args;
      const dto = plainToInstance(GetConfigQueryDto, { scope: 'global', keys });
      expect(dto.keys).toEqual(args);
      expect(validateSync(dto)).toHaveLength(0);
    },
  );
  it('仍拒绝对象形状', () => {
    expect(
      validateSync(
        plainToInstance(GetConfigQueryDto, { scope: 'global', keys: { a: 1 } }),
      ),
    ).not.toHaveLength(0);
  });
});
