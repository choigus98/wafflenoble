import Link from 'next/link';
import { parseAuthorNote } from '@/lib/images';
import { notFound } from 'next/navigation';
import { Fragment, Suspense } from 'react';
import { ChapterBody } from '@/components/reader/chapter-body';
import { ChapterComments } from '@/components/reader/chapter-comments';
import { ChapterCharacters } from '@/components/reader/chapter-characters';
import { ChapterToc } from '@/components/reader/chapter-toc';
import { ChapterKeyNav } from '@/components/reader/chapter-key-nav';
import { ChapterListen } from '@/components/reader/chapter-listen';
import { LikeButton } from '@/components/reader/like-button';
import { NextPreview } from '@/components/reader/next-preview';
import { ReaderSettings } from '@/components/reader/reader-settings';
import { BackToTop } from '@/components/reader/back-to-top';
import { ChapterBookmark } from '@/components/reader/chapter-bookmark';
import { QuoteCopy } from '@/components/reader/quote-copy';
import { ReadTimeTracker } from '@/components/reader/read-time-tracker';
import { ReadingProgress } from '@/components/reader/reading-progress';
import { RemainingTime } from '@/components/reader/remaining-time';
import { ViewTracker } from '@/components/reader/view-tracker';
import { Badge, ButtonLink, Skeleton } from '@/components/ui';
import { formatDate, formatNumber, formatSchedule } from '@/lib/format';
import { charactersInTexts } from '@/lib/character-counts';
import { parseCharacters } from '@/lib/characters';
import { chapterTexts } from '@/lib/content';
import { formatReadingTime, readingMinutes } from '@/lib/reading-time';
import { keyNavHint } from '@/lib/key-nav';
import { getChapterView } from '@/lib/queries/reader';
import { parseId } from '@/lib/utils';

export default function ChapterPage({ params }: PageProps<'/novels/[novelId]/[chapterId]'>) {
  return (
    <Suspense fallback={<ChapterSkeleton />}>
      <ChapterView params={params} />
    </Suspense>
  );
}

async function ChapterView({ params }: Pick<PageProps<'/novels/[novelId]/[chapterId]'>, 'params'>) {
  const { novelId: rawNovelId, chapterId: rawChapterId } = await params;
  const novelId = parseId(rawNovelId);
  const chapterId = parseId(rawChapterId);
  if (!novelId || !chapterId) notFound();
  const data = await getChapterView(novelId, chapterId);
  if (!data) notFound();

  const { viewer, novel, chapter, prev, next, toc, nextScheduledAt, nextOpening, likes, comments, readCount } = data;
  const isReader = viewer.kind === 'reader';
  const minutes = readingMinutes(chapter.charCount);
  // 회차 끝 '이 회차 등장인물': 작품 정보의 등장인물 중 이 회차 본문·템플릿에 나온 인물만
  const characters = parseCharacters(novel.characters);
  const inChapter = characters.length > 0 && chapter.contentHtml ? charactersInTexts(chapterTexts(chapter.contentHtml), characters) : [];
  // 회차 끝 줄의 '← → 키로도 이전 · 다음 화로 넘어가요' (갈 수 있는 쪽만)
  const keyHint = keyNavHint(Boolean(prev), Boolean(next));

  return (
    // data-reading: 이 화면에서는 읽기 설정 '본문 폭'을 따른다 (globals.css)
    <article data-reading="" className="pt-6">
      <header className="flex items-start justify-between gap-3 border-b border-line pb-5">
        <div className="min-w-0 space-y-1.5">
          <Link href={`/novels/${novel.id}`} className="block truncate text-sm font-semibold text-accent hover:underline">
            {novel.title}
          </Link>
          {/* '맨 위로'를 누르면 포커스가 여기로 온다 */}
          <h1
            id="chapter-title"
            tabIndex={-1}
            // 화면 낭독기가 '3화템플릿'처럼 붙여 읽지 않게 이름을 직접 준다 (글자 사이 띄어쓰기는 낭독기에서 빠질 수 있어서)
            aria-label={chapter.title ? `${chapter.position}화 ${chapter.title}` : `${chapter.position}화`}
            className="text-xl leading-snug font-bold tracking-tight break-keep outline-none sm:text-2xl"
          >
            <span className="mr-1 text-muted">{chapter.position}화</span> {chapter.title}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            {chapter.publishedAt && chapter.visibleNow ? formatDate(chapter.publishedAt) : null}
            {minutes !== null ? (
              <span className="flex items-center gap-1">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>
                  <span className="sr-only">읽는 시간 </span>
                  {formatReadingTime(minutes)}
                </span>
              </span>
            ) : null}
            {chapter.status === 'draft' ? <Badge tone="danger">미리보기 · 임시저장</Badge> : null}
            {chapter.status === 'published' && !chapter.visibleNow && chapter.publishedAt ? (
              <Badge tone="danger">미리보기 · {formatSchedule(chapter.publishedAt)} 공개 예정</Badge>
            ) : null}
          </p>
        </div>
        {/* 목차 목록은 이 묶음의 오른쪽 끝에 맞춰 펼쳐진다 */}
        <div data-print-hide="" className="relative flex shrink-0 gap-2">
          {/* 소리 내어 듣기: 이 브라우저에 음성 읽기가 있을 때만 단추가 보인다 */}
          {chapter.contentHtml ? (
            <ChapterListen
              key={chapter.id}
              // 끝까지 들으면 '다음 화도 듣기' (길드원에게 공개된 다음 화일 때만 — 다음 화 미리 보기와 같은 조건)
              next={next && nextOpening !== null ? { href: `/novels/${novel.id}/${next.id}`, label: `${next.position}화` } : null}
            />
          ) : null}
          {toc.length > 1 ? (
            <ChapterToc
              // 다른 회차로 가면 닫힌 상태로 새로 그린다
              key={chapter.id}
              novelId={novel.id}
              currentId={chapter.id}
              items={toc.map((item) => ({
                id: item.id,
                position: item.position,
                title: item.title,
                read: item.readByMe,
                note: item.status === 'draft' ? '임시저장' : item.scheduled ? '예약' : null,
              }))}
            />
          ) : null}
          <ReaderSettings
            share={
              novel.isPublished && chapter.visibleNow
                ? {
                    path: `/novels/${novel.id}/${chapter.id}`,
                    title: novel.title,
                    chapterLabel: chapter.title ? `${chapter.position}화 「${chapter.title}」` : `${chapter.position}화`,
                  }
                : undefined
            }
          />
        </div>
      </header>

      {chapter.contentHtml ? (
        <ChapterBody html={chapter.contentHtml} />
      ) : (
        <p className="py-16 text-center text-muted">아직 본문이 없어요.</p>
      )}

      {inChapter.length > 0 ? <ChapterCharacters characters={inChapter} /> : null}

      {chapter.authorNote ? (
        <aside aria-labelledby="author-note-title" className="mb-10 rounded-2xl bg-surface-2 px-5 py-4">
          <h2 id="author-note-title" className="text-xs font-semibold text-muted">
            작가의 말
          </h2>
          <div className="mt-1.5 space-y-3">
            {parseAuthorNote(chapter.authorNote).map((part, index) =>
              part.type === 'text' ? (
                <p key={index} className="text-[15px] leading-relaxed whitespace-pre-line break-keep">
                  {part.text}
                </p>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={index} src={`/img/${part.id}`} alt="작가가 올린 사진" loading="lazy" className="mx-auto max-h-[70vh] w-auto max-w-full rounded-xl" />
              ),
            )}
          </div>
        </aside>
      ) : null}

      {/* 좁은 화면에서는 오른쪽 아래 떠 있는 단추(듣기·책갈피·맨 위로)가 다음 화 단추를 덮지 않게, 맨 아래까지 내리면 단추 줄이 그 위로 오도록 아래 여백을 더 둔다 */}
      <footer data-print-hide="" className="space-y-7 border-t border-line pt-7 pb-24 lg:pb-0">
        <div className="flex flex-col items-center gap-3">
          <LikeButton
            chapterId={chapter.id}
            initial={likes}
            disabledReason={isReader ? null : '관리자는 좋아요를 누를 수 없어요'}
          />
          <p className="text-xs text-muted">{formatNumber(readCount)}명이 읽었어요</p>
        </div>

        {/* 다음 화 미리 보기(길드원에게 공개된 다음 화일 때만)는 이전·다음 단추와 한 묶음으로 가깝게 */}
        <div className="space-y-3">
          {next && nextOpening !== null ? (
            <NextPreview href={`/novels/${novel.id}/${next.id}`} position={next.position} title={next.title} opening={nextOpening} />
          ) : null}
          <nav className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {prev ? (
              <ButtonLink href={`/novels/${novel.id}/${prev.id}`} variant="secondary" aria-keyshortcuts="ArrowLeft" className="justify-start truncate">
                ← {prev.position}화
              </ButtonLink>
            ) : (
              <span />
            )}
            <ButtonLink href={`/novels/${novel.id}`} variant="ghost">
              목록
            </ButtonLink>
            {next ? (
              <ButtonLink href={`/novels/${novel.id}/${next.id}`} aria-keyshortcuts="ArrowRight" className="justify-end truncate">
                {next.position}화 →
              </ButtonLink>
            ) : nextScheduledAt ? (
              <span className="text-right text-xs leading-snug text-muted">
                다음 화
                <br />
                <span className="font-semibold text-fg">{formatSchedule(nextScheduledAt)}</span>
              </span>
            ) : (
              <span className="text-right text-xs text-muted">마지막 화예요</span>
            )}
          </nav>
          {/* ←/→로 넘기는 안내는 키보드가 있는 기기(마우스 · 트랙패드)에서만 작게 (ChapterKeyNav) */}
          {keyHint ? (
            <p className="hidden text-center text-xs text-muted pointer-fine:block">
              {/* 키 사이는 진짜 띄어쓰기 (낭독기가 '←→키로도'처럼 붙여 읽지 않게) */}
              {keyHint.keys.map((key) => (
                <Fragment key={key}>
                  <kbd className="inline-block min-w-5 rounded-md border border-line bg-surface px-1 text-center font-sans text-[11px] leading-[18px] text-fg">{key}</kbd>{' '}
                </Fragment>
              ))}
              {keyHint.text}
            </p>
          ) : null}
        </div>

        {/* 댓글: 길드원끼리는 익명, 작가에게는 이름이 보인다 */}
        <div className="border-t border-line pt-7">
          <ChapterComments
            key={chapter.id}
            chapterId={chapter.id}
            initial={comments}
            canWrite={isReader && chapter.visibleNow && novel.isPublished}
            isAdmin={viewer.kind === 'admin'}
          />
        </div>
      </footer>

      {isReader && chapter.visibleNow ? <ViewTracker chapterId={chapter.id} /> : null}
      <ReadingProgress chapterId={chapter.id} />
      {/* 이 기기에서 읽은 시간 세기 ('내 기록'의 오늘 읽은 시간) */}
      <ReadTimeTracker />
      {/* 읽어 내려가면 오른쪽 위에 '약 3분 남음' (3분 넘는 회차만) */}
      <RemainingTime charCount={chapter.charCount} />
      <BackToTop targetId="chapter-title" />
      {chapter.contentHtml ? <ChapterBookmark novelId={novel.id} chapterId={chapter.id} position={chapter.position} title={chapter.title} /> : null}
      {/* 본문 글을 고르면 '출처와 함께 복사' (읽기 설정에서 켠 기기만, 링크는 길드원이 들어올 수 있는 회차일 때만) */}
      {chapter.contentHtml ? (
        <QuoteCopy
          title={novel.title}
          chapterLabel={chapter.title ? `${chapter.position}화 「${chapter.title}」` : `${chapter.position}화`}
          path={novel.isPublished && chapter.visibleNow ? `/novels/${novel.id}/${chapter.id}` : null}
        />
      ) : null}
      <ChapterKeyNav
        prevHref={prev ? `/novels/${novel.id}/${prev.id}` : null}
        nextHref={next ? `/novels/${novel.id}/${next.id}` : null}
      />
    </article>
  );
}

function ChapterSkeleton() {
  return (
    <div className="pt-6">
      <div className="space-y-2 border-b border-line pb-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="space-y-3 py-9">
        {Array.from({ length: 10 }, (_, index) => (
          <Skeleton key={index} className={index % 3 === 2 ? 'h-5 w-2/3' : 'h-5'} />
        ))}
      </div>
    </div>
  );
}
