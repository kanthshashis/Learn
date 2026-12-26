/* A stand-in for the AI model. It recognises each kind of request by its words and gives a fixed answer.
   Some answers hold HTML on purpose: the site must show it as text and never run it. */
window.asked = [];
window.LEARN_MODEL_HOST = async () => async messages => {
  const s = JSON.stringify(messages);
  window.asked.push(s);
  await new Promise(r => setTimeout(r, 60));
  if (window.failWith) throw { code: window.failWith };
  const reply = v => ({ text: '```json\n' + JSON.stringify(v) + '\n```' });
  if (/design short professional/.test(s))
    return reply({
      name: 'Safe jobs',
      line: 'Run scheduled jobs that never run twice.',
      path: 'Operations',
      level: 'Senior',
      outcomes: ['Spot a double run', 'Choose a lock'],
      metric: 'Jobs that ran twice',
      guard: 'Late jobs',
      chapters: [
        { t: 'Two servers, one job', goal: 'See it', min: 7 },
        { t: 'Locks that expire', goal: 'Pick one', min: 9 },
      ],
      project: { t: 'Fix one job', why: 'Do it', steps: ['Find it'], done: ['Test'] },
    });
  if (/Write one chapter/.test(s))
    return reply({
      body:
        '## What went wrong\n' +
        'A job ran twice because two servers started it at the same time. '.repeat(10) +
        '\n\n- **First** check the lock\n- <img src=x onerror=alert(1)>\n\n```\nrun();\n```\n> Ask who owns it.',
      q: {
        s: 'What first?',
        o: [
          ['Lock', 'Right'],
          ['Wait', 'No'],
          ['Restart', 'No'],
          ['Ignore', 'No'],
        ],
        a: 0,
      },
    });
  if (/write judgement cases/.test(s))
    return reply({
      t: 'Leave policy change',
      ctx: 'Assume 400 people work here and the rule starts on Monday.',
      code: 'Carry over: unlimited',
      o: [
        'Approve. People like more freedom',
        'Block. The cost has no upper limit',
        'Block. The wording is too short here',
        'Block. Managers were not asked',
      ],
      a: 1,
      why: 'Unused leave becomes a debt that grows each year and must be paid when people leave.',
      fix: 'Carry over: 10 days',
      rule: 'Every promise needs an upper limit.',
    });
  if (/You defend/.test(s)) return reply({ replies: [{ id: 1, verdict: 'agree', reply: 'True. <img src=x onerror=alert(2)>', line: 2 }] });
  if (/one of two attackers/.test(s) && /subject is load and failure/.test(s))
    return reply({
      claims: [
        {
          line: 2,
          quote: 'int n = count.get(id)',
          claim: 'Two threads <b>lose</b> a count.',
          trigger: 'Both read 4.',
          failure: 'The total is wrong.',
          needs: '',
          test: 'Run two threads.',
        },
        { line: 1, quote: 'totally invented()', claim: 'x', trigger: 'y', failure: 'z' },
      ],
    });
  if (/one of two attackers/.test(s)) return reply({ claims: [] });
  return { text: 'Look at line 2 first. <img src=x onerror=alert(3)>' };
};
