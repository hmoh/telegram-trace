function formatTs(baseMs: number, offsetMs: number): string {
  const d = new Date(baseMs + offsetMs);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

function buildHexDumpEucKrSample(): string {
  // EUC-KR hex bytes for: 000060MCA TR1001000120261218101500G202612180048           20261218E504
  const sampleAsciiAndKorean = [
    ...'000060MCA TR1001000120261218101500G202612180048           20261218E504    '
      .split('')
      .map((c) => c.charCodeAt(0)),
    // "홍길동" in EUC-KR (C8 AB B1 E6 B5 BF) + spaces
    0xc8, 0xab, 0xb1, 0xe6, 0xb5, 0xbf, 0x20, 0x20, 0x20, 0x20,
  ];
  return sampleAsciiAndKorean
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

export interface GeneratedSampleFile {
  name: string;
  content: string;
}

export function generateRealisticSampleLogFiles(): GeneratedSampleFile[] {
  const baseMs = new Date('2026-12-18T10:15:00.000').getTime();
  const mcaLines: string[] = [];
  const coreLines: string[] = [];
  const fepLines: string[] = [];

  for (let i = 1; i <= 90; i++) {
    const guid = `GUID20261218${String(i).padStart(4, '0')}`;
    const txStartOffset = i * 4000;
    const isBottleneck = i === 24;
    const isErrorSpike = i >= 45 && i <= 62;
    const isHexErrorSample = i === 48;

    const reqPayload = `000142MCA TR1001000120261218101500${guid.padEnd(24, ' ')}202612180000    110234567890    0883330987654321   0000001500000홍길동        12월급여이체        `;
    const okFepPayload = `0142BC010210FEP20261218100김철수    00290123456스타벅스강남점      00000058000020261218KRW90123499GS25역삼본점        00000012505020261217KRWN`;

    // MCA ingress
    mcaLines.push(
      `${formatTs(baseMs, txStartOffset)} [INFO] [MCA] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=0000] [MS=11] REQ=${reqPayload}`
    );

    // CORE processing
    const coreStart = txStartOffset + 18;
    const coreElapsed = 24 + (i % 15);
    if (isErrorSpike && i % 4 === 0) {
      coreLines.push(
        `${formatTs(baseMs, coreStart)} [ERROR] [CORE] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=E401] [MS=${coreElapsed}] 계정계 잔액 부족 검증 실패 (출금계좌 한도 초과)`
      );
      mcaLines.push(
        `${formatTs(baseMs, coreStart + coreElapsed + 6)} [ERROR] [MCA] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=E401] [MS=${coreElapsed + 24}] 채널 오류 응답 회신`
      );
      continue;
    }

    coreLines.push(
      `${formatTs(baseMs, coreStart)} [INFO] [CORE] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=0000] [MS=${coreElapsed}] 계정계 출금 가승인 완료`
    );

    // FEP external agency call
    const fepStart = coreStart + coreElapsed + 12;
    if (isBottleneck) {
      fepLines.push(
        `${formatTs(baseMs, fepStart)} [WARN] [FEP] [GUID=${guid}] [TR=FEP_APPR_0210] [RSP=0000] [MS=1380] 대외기관 응답 지연 감지 RES=${okFepPayload}`
      );
      mcaLines.push(
        `${formatTs(baseMs, fepStart + 1392)} [INFO] [MCA] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=0000] [MS=1448] 채널 최종 정상 응답`
      );
    } else if (isErrorSpike) {
      const fepElapsed = 320 + (i % 5) * 90;
      const errCode = i % 3 === 0 ? 'E503' : 'E504';
      if (isHexErrorSample) {
        fepLines.push(
          `${formatTs(baseMs, fepStart)} [ERROR] [FEP] [GUID=${guid}] [TR=FEP_APPR_0210] [RSP=${errCode}] [MS=${fepElapsed}] 대외기관 소켓 타임아웃 덤프 HEX=${buildHexDumpEucKrSample()}`
        );
      } else {
        fepLines.push(
          `${formatTs(baseMs, fepStart)} [ERROR] [FEP] [GUID=${guid}] [TR=FEP_APPR_0210] [RSP=${errCode}] [MS=${fepElapsed}] 대외기관 응답 지연 타임아웃 (socket read timeout) RES=000060FEP TR1001000120261218101500${guid.padEnd(24, ' ')}20261218${errCode}`
        );
      }
      coreLines.push(
        `${formatTs(baseMs, fepStart + fepElapsed + 8)} [WARN] [CORE] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=${errCode}] [MS=15] 망취소 보상 트랜잭션 수행`
      );
      mcaLines.push(
        `${formatTs(baseMs, fepStart + fepElapsed + 26)} [ERROR] [MCA] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=${errCode}] [MS=${fepElapsed + 82}] 대외연동 실패 응답`
      );
    } else {
      const fepElapsed = 35 + (i % 25);
      fepLines.push(
        `${formatTs(baseMs, fepStart)} [INFO] [FEP] [GUID=${guid}] [TR=FEP_APPR_0210] [RSP=0000] [MS=${fepElapsed}] RES=${okFepPayload}`
      );
      mcaLines.push(
        `${formatTs(baseMs, fepStart + fepElapsed + 8)} [INFO] [MCA] [GUID=${guid}] [TR=MCA_TR_1001] [RSP=0000] [MS=${fepElapsed + 62}] 채널 최종 정상 응답`
      );
    }
  }

  return [
    { name: 'mca_gateway.log', content: mcaLines.join('\n') },
    { name: 'core_banking.log', content: coreLines.join('\n') },
    { name: 'fep_external.log', content: fepLines.join('\n') },
  ];
}
