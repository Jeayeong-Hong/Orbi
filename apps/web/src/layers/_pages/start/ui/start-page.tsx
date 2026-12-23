import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/layers/widgets/app-shell";
import styles from "./start-page.module.css";

const version = "0.2.0";
const release = `https://github.com/Jeayeong-Hong/Orbi/releases/tag/v${version}`;
const installer = `https://github.com/Jeayeong-Hong/Orbi/releases/download/v${version}/Orbi-Setup-${version}-x64.exe`;
const screenshots = `/orbi/desktop-${version}`;

export const metadata: Metadata = {
  title: { absolute: "Orbi · Windows용 개인 플래너" },
  description: "오늘의 할 일부터 다음 주 계획까지. Windows용 Orbi를 받아 할 일, 루틴, 주간 회고를 한곳에서 관리하세요.",
};

function DownloadLink() {
  return <a className={styles.download} href={installer}>Windows용 다운로드 <span aria-hidden="true">↓</span></a>;
}

export function StartPage() {
  return (
    <AppShell className={styles.page} skipClassName={styles.skip}
      header={<header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <Link href="/" className={styles.brand} aria-label="Orbi 시작 화면">
            <span className={styles.mark} aria-hidden="true"><span /></span>Orbi
          </Link>
          <nav aria-label="주 메뉴" className={styles.nav}>
            <a href="#overview">제품 소개</a>
            <a href="#download">다운로드</a>
          </nav>
        </div>
      </header>}
      footer={<footer className={`${styles.container} ${styles.footer}`}>
        <span>Orbi</span>
        <a href="https://github.com/Jeayeong-Hong/Orbi">GitHub <span aria-hidden="true">↗</span></a>
      </footer>}>
        <section className={`${styles.container} ${styles.hero}`} aria-labelledby="orbi-title">
          <div className={styles.heroCopy}>
            <p className={styles.platform}>Windows용 개인 플래너</p>
            <h1 id="orbi-title">오늘의 할 일부터 <em>다음 주 계획까지.</em></h1>
            <p className={styles.lede}>오늘 할 일과 루틴을 체크하고, 주간 회고에서 정한 다음 행동을 날짜별 계획에 추가하세요.</p>
            <DownloadLink />
            <p className={styles.version}>v{version} <span aria-hidden="true">·</span> Windows x64 <span aria-hidden="true">·</span> 설치형</p>
          </div>
          <figure className={styles.heroFigure}>
            <Image src={`${screenshots}/today.jpg`} alt="Orbi의 오늘 화면. 할 일, 주간 루틴, 어제 기록과 한 줄 메모가 한 화면에 표시됩니다."
              width={1320} height={880} sizes="(min-width: 1240px) 780px, (min-width: 900px) 61vw, 94vw" preload />
          </figure>
        </section>

        <section className={`${styles.container} ${styles.overview}`} id="overview" aria-labelledby="overview-title">
          <div className={styles.sectionLead}>
            <p className={styles.platform}>제품 소개</p>
            <h2 id="overview-title">매일의 기록이<br />다음 계획으로 이어져요.</h2>
            <p>할 일은 날짜와 마감일로 관리하고, 반복할 일은 주간 루틴에 담으세요. 미완료 항목은 따로 모아볼 수 있습니다.</p>
          </div>
          <div className={styles.featureGrid}>
            <article className={styles.feature}>
              <div className={styles.featureCopy}>
                <h3>주간 회고에서 다음 행동으로</h3>
                <p>이번 주를 돌아보고 다음 행동을 적으세요. 날짜를 골라 할 일로 등록하고 다음 회고에서 완료 여부를 볼 수 있어요.</p>
              </div>
              <Image src={`${screenshots}/review.jpg`} alt="주간 회고 화면에 회고 입력란과 다음 주 계획 등록 목록이 표시됩니다."
                width={1320} height={880} sizes="(min-width: 900px) 46vw, 94vw" />
            </article>
            <article className={styles.feature}>
              <div className={styles.featureCopy}>
                <h3>한 달과 한 해의 달성 기록</h3>
                <p>달력에서 하루의 기록을 열고 루틴별 완료 횟수와 달성률을 비교하세요. 반복 요일을 바꿔도 지난 기록은 남습니다.</p>
              </div>
              <Image src={`${screenshots}/records.jpg`} alt="달성 기록 화면에 월간 달력, 연간 그래프, 루틴별 달성률이 표시됩니다."
                width={1320} height={880} sizes="(min-width: 900px) 46vw, 94vw" />
            </article>
          </div>
        </section>

        <section className={`${styles.container} ${styles.install}`} id="download" aria-labelledby="download-title">
          <div className={styles.installIntro}>
            <p className={styles.platform}>Windows x64 설치형</p>
            <h2 id="download-title">Orbi 받기</h2>
            <p>다운로드한 설치 파일을 실행하세요. 같은 Windows 계정에서 쓰던 ZIP 버전의 기록을 설치형에서도 이어서 열 수 있어요.</p>
            <DownloadLink />
            <a className={styles.release} href={release}>v{version} 릴리스 노트와 체크섬 <span aria-hidden="true">↗</span></a>
          </div>
          <dl className={styles.details}>
            <div>
              <dt>기록 저장 위치</dt>
              <dd>기록은 이 PC의 <code>%APPDATA%\Orbi</code>에 저장됩니다. 앱에서 JSON 백업을 내보내고 복원할 수 있습니다.</dd>
            </div>
            <div>
              <dt>설치 파일 확인</dt>
              <dd>이 설치 파일에는 코드 서명이 없어 Windows에서 경고할 수 있습니다. 공식 GitHub 릴리스의 SHA-256 체크섬으로 파일을 확인할 수 있습니다.</dd>
            </div>
          </dl>
        </section>
    </AppShell>
  );
}
