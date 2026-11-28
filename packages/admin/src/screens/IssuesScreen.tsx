import type { Dataset } from "../../../shared/src/types/data";
import { Badge, Button, ErrorNote, Loading, Table, Td, Th } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { fetchValidate } from "../lib/api";
import { cn } from "../lib/cn";
import { focusIssue, type FocusEntity } from "../lib/focus";

const JUMPABLE = /^(works|stops|authors|places)\[(\d+)\]/;

export function IssuesScreen({ dataset }: { dataset?: Dataset }) {
  const result = useAsync(fetchValidate);

  if (result.loading) return <Loading />;
  if (result.error !== undefined) return <ErrorNote>{result.error}</ErrorNote>;

  const issues = result.data?.issues ?? [];
  const errors = result.data?.errors ?? 0;
  const warnings = result.data?.warnings ?? 0;

  const idOf = (entity: FocusEntity, index: number): string | undefined => {
    if (dataset === undefined) return undefined;
    if (entity === "works") return dataset.works[index]?.id;
    if (entity === "stops") return dataset.stops[index]?.id;
    if (entity === "authors") return dataset.authors[index]?.id;
    return dataset.places[index]?.id;
  };

  const jump = (path: string) => {
    const match = JUMPABLE.exec(path);
    if (match === null) return;
    const entity = match[1] as FocusEntity;
    const id = idOf(entity, Number(match[2]));
    if (id === undefined) return;
    focusIssue({ entity, id });
    window.location.hash = `#/${entity}`;
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 text-[13px]">
        <Badge tone={errors > 0 ? "cinnabar" : "water"}>{errors} 错误</Badge>
        <Badge tone="muted">{warnings} 警告</Badge>
        <Button onClick={result.reload}>重跑</Button>
        <span className="text-[12px] text-ink-faint">
          L1 数据集 + L2 来源（正文 / 词牌对底本与登记表）· 可定位的行可点击
        </span>
      </div>
      {issues.length === 0 ? (
        <div className="border border-water/40 bg-water/5 px-3 py-10 text-center text-[13px] text-water">
          两层校验全部通过
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="w-20">级别</Th>
              <Th className="w-64">路径</Th>
              <Th>说明</Th>
            </tr>
          </thead>
          <tbody>
            {issues.map((issue, index) => {
              const jumpable = dataset !== undefined && JUMPABLE.test(issue.path);
              return (
                <tr
                  key={`${issue.path}-${String(index)}`}
                  onClick={jumpable ? () => jump(issue.path) : undefined}
                  className={cn("hover:bg-paper-deep/60", jumpable && "cursor-pointer")}
                  title={jumpable ? "点击跳到对应记录" : undefined}
                >
                  <Td>
                    <Badge tone={issue.level === "error" ? "cinnabar" : "muted"}>
                      {issue.level === "error" ? "错误" : "警告"}
                    </Badge>
                  </Td>
                  <Td className="font-mono text-[12px] text-ink-soft">{issue.path}</Td>
                  <Td>{issue.message}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}
