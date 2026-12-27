import assert from "node:assert/strict";
import test from "node:test";

async function loadSubject() {
  return import("./file-fuzzy.ts");
}

test("plain completions preserve literal @, Unicode spaces, directories, batches and line ranges", async () => {
  const { buildAtInsertText, buildAtMentionText, buildFileAtMentionsText, buildFileLineMentionText } = await loadSubject();
  assert.equal(buildAtMentionText("@types/a.ts", false, true), "@types/a.ts ");
  assert.equal(buildAtMentionText("my dir", true, true), '"my dir/" ');
  assert.equal(buildFileAtMentionsText(["src/a", "会議　メモ.md"], true), 'src/a "会議　メモ.md" ');
  assert.equal(buildFileLineMentionText("my dir/a", 4, 2, true), '"my dir/a":2-4 ');
  assert.deepEqual(buildAtInsertText("a.ts", false, false, true), { text: "a.ts ", cursorOffset: 5 });
  assert.deepEqual(buildAtInsertText("dir", true, false, true), { text: "dir/", cursorOffset: 4 });
  assert.deepEqual(buildAtInsertText("my dir", true), { text: '@"my dir/"', cursorOffset: 9 });
});

test("builds closed file mentions and quotes paths containing spaces", async () => {
  const { buildAtMentionText, buildFileAtMentionsText } = await loadSubject();

  assert.equal(buildAtMentionText("notes/todo.md", false), "@notes/todo.md ");
  assert.equal(buildAtMentionText("project files/design brief.md", false), "@\"project files/design brief.md\" ");
  assert.equal(
    buildFileAtMentionsText(["notes/todo.md", "project files/design brief.md"]),
    "@notes/todo.md @\"project files/design brief.md\" ",
  );
});

test("builds line-scoped file mentions", async () => {
  const { buildFileLineMentionText } = await loadSubject();

  assert.equal(buildFileLineMentionText("src/app.ts", 12, 12), "@src/app.ts:12 ");
  assert.equal(buildFileLineMentionText("src/app.ts", 18, 12), "@src/app.ts:12-18 ");
  assert.equal(
    buildFileLineMentionText("project files/app.ts", 3, 9),
    "@\"project files/app.ts\":3-9 ",
  );
  assert.equal(buildFileLineMentionText("src/app.ts", 0, 0), "@src/app.ts:1 ");
});
