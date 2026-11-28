import { assessComments, groupByUrgency } from "../engine/assess.js";
import { describeFileProblems, describeLoaded, describeUsage } from "../input/messages.js";
import { loadInputs } from "./load-inputs.js";
import { describeResults } from "./results.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const [commentsPath, answersPath] = args;
  if (args.length !== 2 || commentsPath === undefined || answersPath === undefined) {
    for (const line of describeUsage()) {
      console.error(line);
    }
    process.exitCode = 1;
    return;
  }

  const result = await loadInputs(commentsPath, answersPath);

  if (!result.ok) {
    result.reports.forEach((report, index) => {
      if (index > 0) {
        console.error("");
      }
      for (const line of describeFileProblems(report.path, report.source, report.problems)) {
        console.error(line);
      }
    });
    process.exitCode = 1;
    return;
  }

  console.log(describeLoaded(result.value.comments.length));
  console.log("");
  const groups = groupByUrgency(assessComments(result.value.comments, result.value.answers));
  for (const line of describeResults(groups)) {
    console.log(line);
  }
  process.exitCode = 0;
}

await main();
