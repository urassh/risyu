import { type CatalogCourse, departments } from "@risyu/shared";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSchedule, quarterLabel, roomLabel, slotLabel } from "../format";

type CourseDetailDialogProps = {
  course: CatalogCourse | undefined;
  onClose: () => void;
  /** 詳細の下に出す操作（時間割への追加・外すなど） */
  action?: React.ReactNode;
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5rem_1fr] gap-2 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function CourseDetailDialog({ course, onClose, action }: CourseDetailDialogProps) {
  return (
    <Dialog open={course !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {course && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-1.5 pr-6 text-left">
                {course.name}
                {course.isRetake && <Badge variant="destructive">再履修</Badge>}
                {course.classLabel && <Badge variant="secondary">{course.classLabel}</Badge>}
              </DialogTitle>
              <DialogDescription className="text-left">
                {formatSchedule(course.slots)}
              </DialogDescription>
            </DialogHeader>
            <dl className="divide-y text-sm">
              <Row label="講義コード">
                <span className="font-mono">{course.code}</span>
              </Row>
              <Row label="担当">{course.instructors.join("、") || "—"}</Row>
              <Row label="コマ">
                {course.slots.length === 0 ? (
                  "曜限なし"
                ) : (
                  <ul className="space-y-0.5">
                    {course.slots.map((slot) => (
                      <li key={`${slot.quarter}-${slot.day}-${slot.period}`}>
                        {quarterLabel(slot.quarter)} {slotLabel(slot)}
                        <span className="ml-2 text-muted-foreground">
                          {slot.room ? roomLabel(slot.room) : "教室未定"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Row>
              <Row label="対象">
                {course.targets.length === 0 ? (
                  "—"
                ) : (
                  <ul className="space-y-1.5">
                    {course.targets.map((target) => (
                      <li key={`${target.department}-${target.year}`}>
                        {departments[target.department].name} {target.year}年
                        {target.eligibilityNote && (
                          <span className="block text-xs text-muted-foreground">
                            {target.eligibilityNote}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Row>
              {course.note && <Row label="備考">{course.note}</Row>}
            </dl>
            {action && <div className="border-t pt-4">{action}</div>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
