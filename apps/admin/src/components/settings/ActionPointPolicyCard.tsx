'use client'

import React from 'react'
import { Coins } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { type ActionPointPolicy } from '@/lib/api'

type PolicyKey = 'chatRoomCreate' | 'chatRoomJoin' | 'directMessageRequest' | 'liveRoomCreate' | 'liveRoomJoin'

const POLICY_ITEMS: Array<{ key: PolicyKey; title: string; description: string }> = [
  { key: 'chatRoomCreate', title: '1:1 채팅방 개설', description: '새로운 1:1 대화방을 최초 개설할 때 소모' },
  {
    key: 'chatRoomJoin',
    title: '1:1 채팅방 참여 (기본값 / 개설자 자율 설정)',
    description: '대화방 개설자가 설정한 입장료가 우선 적용되며, 미설정 시 적용되는 관리자 기본값',
  },
  {
    key: 'directMessageRequest',
    title: '1:1 대화/친구 신청',
    description: '상대방에게 친구 또는 1:1 대화 요청을 전송할 때 소모',
  },
  {
    key: 'liveRoomCreate',
    title: '라이브 방송 개설 (호스트)',
    description: '호스트가 새로운 실시간 라이브 방송을 시작할 때 소모',
  },
  {
    key: 'liveRoomJoin',
    title: '라이브 방송 입장/시청 (기본값 / 호스트 자율 설정)',
    description: '호스트가 개설 시 지정한 입장료가 우선 적용되며, 미설정 시 적용되는 관리자 기본값',
  },
]

interface ActionPointPolicyCardProps {
  pointPolicy: ActionPointPolicy
  setPointPolicy: React.Dispatch<React.SetStateAction<ActionPointPolicy>>
  savingPointPolicy: boolean
  handleSavePointPolicy: () => void
}

export function ActionPointPolicyCard({
  pointPolicy,
  setPointPolicy,
  savingPointPolicy,
  handleSavePointPolicy,
}: ActionPointPolicyCardProps) {
  return (
    <Card className="border-amber-200/70 dark:border-amber-900/50 shadow-sm">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-amber-500/5 border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-600">
              <Coins className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg font-bold">액션별 모꼬 꿀떡 소모 정책</CardTitle>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            사용자가 1:1 채팅방 개설, 1:1 대화/친구 신청, 라이브 방송 개설 및 입장 시 소모될 꿀떡을 설정합니다.
            활성화된 항목은 앱에서 사용자에게 사전에 확인 안내창이 표시되며 승인 시에만 소모됩니다.
          </p>
        </div>
        <Button
          onClick={handleSavePointPolicy}
          disabled={savingPointPolicy}
          className="bg-amber-500 hover:bg-amber-600 text-black font-semibold shadow-sm px-5"
        >
          {savingPointPolicy ? '저장 중...' : '꿀떡 정책 저장'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-6 pt-5">
        <div className="grid gap-5 md:grid-cols-2">
          {POLICY_ITEMS.map(({ key, title, description }) => {
            const item = pointPolicy[key]
            return (
              <div key={key} className="rounded-xl border p-4.5 transition bg-card hover:border-amber-400/50 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-base font-semibold text-foreground">{title}</Label>
                    <p className="text-xs text-muted-foreground">{description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('text-xs font-semibold', item.enabled ? 'text-amber-600' : 'text-muted-foreground')}>
                      {item.enabled ? '소모 활성' : '무료 (비활성)'}
                    </span>
                    <Switch
                      checked={item.enabled}
                      onCheckedChange={(checked) =>
                        setPointPolicy((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], enabled: checked },
                        }))
                      }
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <Label className="text-xs text-muted-foreground w-20 shrink-0">소모 꿀떡</Label>
                  <div className="relative flex-1">
                    <Input
                      type="number"
                      min={0}
                      disabled={!item.enabled}
                      value={item.amount}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0)
                        setPointPolicy((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], amount: val },
                        }))
                      }}
                      className="pr-8 font-mono text-right"
                      placeholder="0"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">꿀떡</span>
                  </div>
                  <div className="flex gap-1">
                    {[10, 50, 100].map((inc) => (
                      <Button
                        key={inc}
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!item.enabled}
                        onClick={() =>
                          setPointPolicy((prev) => ({
                            ...prev,
                            [key]: {
                              ...prev[key],
                              amount: prev[key].amount + inc,
                            },
                          }))
                        }
                        className="px-2 text-xs"
                      >
                        +{inc}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
