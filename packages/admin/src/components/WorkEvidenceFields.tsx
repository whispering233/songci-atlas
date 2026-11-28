import { WORK_EVIDENCES, type WorkEvidence } from "../../../shared/src/types/data";
import { Field, Select, Textarea } from "./ui";

interface WorkEvidenceFieldsProps {
  evidence: WorkEvidence;
  note: string | undefined;
  details: string;
  onEvidenceChange: (evidence: WorkEvidence) => void;
  onNoteChange: (note: string | undefined) => void;
  onDetailsChange: (details: string) => void;
}

/** 编年依据三件套：五值枚举、备注、依据细节（逐行） */
export function WorkEvidenceFields({
  evidence,
  note,
  details,
  onEvidenceChange,
  onNoteChange,
  onDetailsChange,
}: WorkEvidenceFieldsProps) {
  return (
    <>
      <Field label="编年依据" hint="存疑 / 组词 时备注必填；未编年必须无年份">
        <Select value={evidence} onChange={(event) => onEvidenceChange(event.target.value as WorkEvidence)}>
          {WORK_EVIDENCES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="备注" hint="编年争议、分段依据、校正说明写在这里">
        <Textarea
          rows={2}
          value={note ?? ""}
          onChange={(event) => onNoteChange(event.target.value === "" ? undefined : event.target.value)}
        />
      </Field>

      <Field label="编年依据细节" hint="每行一条；无前缀的行按上面的依据自动补「编年：」或「未编年：」">
        <Textarea rows={3} value={details} onChange={(event) => onDetailsChange(event.target.value)} />
      </Field>
    </>
  );
}
