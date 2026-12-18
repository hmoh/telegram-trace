import type { DiffIgnoreRule, LogFormatPreset } from '../types/logTrace.ts';

export const SAMPLE_LOG_PRESETS: LogFormatPreset[] = [
  {
    id: 'preset_bracket_std',
    name: '표준 대괄호 MCA·FEP 로그',
    description:
      'YYYY-MM-DD HH:mm:ss.SSS [LEVEL] [SYS] [GUID=...] [TR=...] [RSP=...] [MS=...] 형식',
    lineRegex:
      '^(?<timestamp>\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?)\\s+\\[(?<level>[A-Z]+)\\]\\s+\\[(?<system>[A-Za-z0-9_-]+)\\]\\s+\\[GUID=(?<guid>[^\\]]+)\\](?:\\s+\\[TR=(?<trCode>[^\\]]*)\\])?(?:\\s+\\[RSP=(?<rspCode>[^\\]]*)\\])?(?:\\s+\\[MS=(?<elapsedMs>\\d+)\\])?\\s*(?<message>.*)$',
    payloadExtractRegex: '(?:MSG|REQ|RES)=([\\s\\S]+)$',
    hexExtractRegex: 'HEX=([0-9A-Fa-f\\s]{8,})$',
    errorLevelPattern: '^(ERROR|FATAL|ERR)$',
    successRspCodePattern: '^(00|0000|A0000|OK)$',
    sampleLines: `2026-12-18 10:15:01.102 [INFO] [MCA] [GUID=GUID202612180001] [TR=MCA_TR_1001] [RSP=0000] [MS=14] REQ=000142MCA TR1001000120261218101501GUID202612180001        202612180000    110234567890    0883330987654321   0000001500000홍길동        12월급여이체        
2026-12-18 10:15:01.148 [INFO] [CORE] [GUID=GUID202612180001] [TR=MCA_TR_1001] [RSP=0000] [MS=38] 계정계 출금 처리 완료
2026-12-18 10:15:01.210 [INFO] [FEP] [GUID=GUID202612180001] [TR=FEP_APPR_0210] [RSP=0000] [MS=55] RES=0142BC010210FEP20261218100김철수    00290123456스타벅스강남점      00000058000020261218KRW90123499GS25역삼본점        00000012505020261217KRWN`,
  },
  {
    id: 'preset_pipe_fep',
    name: '파이프(|) 구분 대외계 로그',
    description:
      'TIMESTAMP|LEVEL|SYSTEM|GUID|TR_CD|RSP_CD|ELAPSED_MS|MESSAGE 형식',
    lineRegex:
      '^(?<timestamp>\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?)\\|(?<level>[A-Z]+)\\|(?<system>[^|]+)\\|(?<guid>[^|]+)\\|(?<trCode>[^|]*)\\|(?<rspCode>[^|]*)\\|(?<elapsedMs>\\d*)\\|(?<message>.*)$',
    payloadExtractRegex: '(?:MSG|REQ|RES)=([\\s\\S]+)$',
    hexExtractRegex: 'HEX=([0-9A-Fa-f\\s]{8,})$',
    errorLevelPattern: '^(ERROR|FATAL|ERR)$',
    successRspCodePattern: '^(00|0000|A0000|OK)$',
    sampleLines: `2026-12-18 10:20:00.100|INFO|MCA|G202612189001|TR1001|0000|12|REQ=000060MCA TR1001000120261218102000G202612189001          202612180000    
2026-12-18 10:20:00.285|ERROR|FEP|G202612189001|FEP0210|E504|185|대외기관 타임아웃 발생`,
  },
  {
    id: 'preset_kv_space',
    name: 'Key=Value 공백 구분 로그',
    description:
      'TIMESTAMP LEVEL SYS=... GUID=... TR=... RSP=... MS=... MSG=... 형식',
    lineRegex:
      '^(?<timestamp>\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?)\\s+(?<level>[A-Z]+)\\s+SYS=(?<system>\\S+)\\s+GUID=(?<guid>\\S+)(?:\\s+TR=(?<trCode>\\S+))?(?:\\s+RSP=(?<rspCode>\\S+))?(?:\\s+MS=(?<elapsedMs>\\d+))?\\s*(?<message>.*)$',
    payloadExtractRegex: '(?:MSG|REQ|RES)=([\\s\\S]+)$',
    hexExtractRegex: 'HEX=([0-9A-Fa-f\\s]{8,})$',
    errorLevelPattern: '^(ERROR|FATAL|ERR)$',
    successRspCodePattern: '^(00|0000|A0000|OK)$',
    sampleLines: `2026-12-18 10:25:12.011 INFO SYS=MCA GUID=KV20261218001 TR=TR1001 RSP=0000 MS=9 MSG=요청 수신
2026-12-18 10:25:12.094 ERROR SYS=FEP GUID=KV20261218001 TR=TR1001 RSP=E901 MS=83 MSG=대외망 연결 실패`,
  },
];

export const DEFAULT_DIFF_IGNORE_RULES: DiffIgnoreRule[] = [
  {
    id: 'ign_timestamp',
    label: '타임스탬프 (YYYY-MM-DD HH:mm:ss.SSS)',
    enabled: true,
    pattern: '\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?',
    replacement: '<TIMESTAMP>',
  },
  {
    id: 'ign_guid',
    label: 'GUID 토큰 (GUID=...)',
    enabled: true,
    pattern: 'GUID=[A-Za-z0-9_-]+',
    replacement: 'GUID=<GUID>',
  },
  {
    id: 'ign_uuid',
    label: 'UUID (8-4-4-4-12)',
    enabled: true,
    pattern: '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}',
    replacement: '<UUID>',
  },
  {
    id: 'ign_ms',
    label: '처리시간 ([MS=...])',
    enabled: true,
    pattern: '\\[MS=\\d+\\]',
    replacement: '[MS=<MS>]',
  },
  {
    id: 'ign_ip',
    label: 'IP 주소 (IPv4)',
    enabled: true,
    pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b',
    replacement: '<IP>',
  },
];
