import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

export interface AiStaffMetric {
  id: string;
  name: string;
  role: string;
  status: 'ONLINE' | 'ACTIVE' | 'PROCESSING' | 'IDLE';
  processedCount: number;
  lastActive: string;
}

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/admin-ws',
})
export class AdminGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AdminGateway.name);

  // 8인 전문 AI 직원 실시간 현황
  private staffMetrics: Record<string, AiStaffMetric> = {
    director: {
      id: 'director',
      name: '총괄 팀장 AI',
      role: '7인 보고서 요약 및 원클릭 결재 상신',
      status: 'ONLINE',
      processedCount: 142,
      lastActive: new Date().toISOString(),
    },
    safety: {
      id: 'safety',
      name: '라이브 안전관 AI',
      role: '1:N·1:1 라이브 유해물 실시간 스크리닝 및 채증',
      status: 'ACTIVE',
      processedCount: 8420,
      lastActive: new Date().toISOString(),
    },
    zev: {
      id: 'zev',
      name: '수석 판정관 제브 AI',
      role: '직거래·외부 메신저 유도 차단 및 법률/약관 판정',
      status: 'ONLINE',
      processedCount: 189,
      lastActive: new Date().toISOString(),
    },
    commerce_md: {
      id: 'commerce_md',
      name: '커머스 소싱 MD AI',
      role: '도매매·온채널 마진 분석, 공정위 고시·과장광고 검수',
      status: 'ONLINE',
      processedCount: 246,
      lastActive: new Date().toISOString(),
    },
    auditor: {
      id: 'auditor',
      name: '재무·에스크로 감사관 AI',
      role: '꿀떡 충전·선물 자전거래 및 에스크로 정산 이상 탐지',
      status: 'ONLINE',
      processedCount: 312,
      lastActive: new Date().toISOString(),
    },
    cs: {
      id: 'cs',
      name: '고객행복·분쟁 중재관 AI',
      role: 'CS 초안 생성, 중고·마켓 분쟁 증빙 요약 및 소명 검토',
      status: 'IDLE',
      processedCount: 95,
      lastActive: new Date().toISOString(),
    },
    growth: {
      id: 'growth',
      name: '그로스·이벤트 분석관 AI',
      role: '룰렛·공동구매·선물 전환율 분석 및 타겟 푸시 제안',
      status: 'ONLINE',
      processedCount: 118,
      lastActive: new Date().toISOString(),
    },
    ops_guard: {
      id: 'ops_guard',
      name: '인프라·연동 감시관 AI',
      role: 'PG·아고라·홈택스·도매처 API 및 배치 정상 여부 감시',
      status: 'ACTIVE',
      processedCount: 514,
      lastActive: new Date().toISOString(),
    },
  };

  handleConnection(client: Socket) {
    this.logger.log(`Admin client connected: ${client.id}`);
    // 초기 AI 직원 상태 전송
    client.emit('AI_STAFF_METRICS', Object.values(this.staffMetrics));
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Admin client disconnected: ${client.id}`);
  }

  getStaffMetrics(): AiStaffMetric[] {
    return Object.values(this.staffMetrics);
  }

  incrementProcessed(staffId: keyof typeof this.staffMetrics) {
    if (this.staffMetrics[staffId]) {
      this.staffMetrics[staffId].processedCount += 1;
      this.staffMetrics[staffId].lastActive = new Date().toISOString();
      this.staffMetrics[staffId].status = 'PROCESSING';
      this.server?.emit('AI_STAFF_METRICS', Object.values(this.staffMetrics));

      setTimeout(() => {
        if (this.staffMetrics[staffId]) {
          this.staffMetrics[staffId].status = 'ONLINE';
          this.server?.emit('AI_STAFF_METRICS', Object.values(this.staffMetrics));
        }
      }, 3000);
    }
  }

  broadcastNewDecision(decision: any) {
    this.logger.log(`[AdminGateway] 새 AI 결재 안건 푸시: #${decision.id}`);
    this.server?.emit('AI_DECISION_NEW', decision);
  }

  broadcastDecisionUpdated(decision: any) {
    this.logger.log(`[AdminGateway] AI 결재 안건 갱신: #${decision.id}`);
    this.server?.emit('AI_DECISION_UPDATED', decision);
  }
}
