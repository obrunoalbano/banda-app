import { Anybody, Instrument_Sans } from "next/font/google";
import type { CSSProperties } from "react";
import { PRODUCT_NAME, PRODUCT_SITE_URL } from "@/components/ui/Brand";
import { StarIcon } from "@/components/ui/icons";
import { cx } from "@/components/ui/styles";
import { EPK_IMAGE, EPK_SECTION_LABELS, photoWidths, releaseParagraphs, videoBlocks } from "@/lib/epk";
import type { EpkContent } from "@/lib/epk-query";
import { averageLabel, MAX_STARS, ratingCountLabel } from "@/lib/reviews";
import styles from "./EpkPage.module.css";
import { EpkVideo } from "./EpkVideo";

const titleFont = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-epk-titulo" });
const textFont = Instrument_Sans({ subsets: ["latin"], variable: "--font-epk-texto" });

/** Página do EPK (pública e prévia). Seção sem conteúdo não aparece; a marca do app sai no plano Pro. */
export function EpkPage({ epk, showBrand }: { epk: EpkContent; showBrand: boolean }) {
  const { band, cover } = epk;
  const paragraphs = releaseParagraphs(epk.release);
  const testimonials = [...epk.testimonials, ...epk.contractorTestimonials];
  const ratios = epk.photos.map((p) => p.width / p.height);
  const narrow = photoWidths(ratios, "narrow");
  const wide = photoWidths(ratios, "wide");

  return (
    <div className={cx(styles.epk, titleFont.variable, textFont.variable)}>
      <header className={cx(styles.capa, styles.lado)}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagem já otimizada no envio (WebP em dois tamanhos)
          <img
            className={styles.fotoCapa}
            src={cover.large}
            srcSet={`${cover.small} ${EPK_IMAGE.cover.small}w, ${cover.large} ${EPK_IMAGE.cover.large}w`}
            // No celular a foto é cortada nas laterais: ela é desenhada mais larga que a tela.
            sizes="(max-width: 759px) 700px, 100vw"
            alt={`Foto de ${band.name}`}
            fetchPriority="high"
            style={{ "--foco": `${cover.focus}%` } as CSSProperties}
          />
        ) : null}
        <div className={styles.textoCapa}>
          <div className={styles.sombra} />
          <h1 className={styles.nome}>{band.name}</h1>
          {epk.tagline ? <p className={styles.frase}>{epk.tagline}</p> : null}
          {epk.rating ? (
            <p className={styles.nota}>
              <StarIcon aria-hidden />
              {averageLabel(epk.rating.average)} de {MAX_STARS}, em {ratingCountLabel(epk.rating.count)}
            </p>
          ) : null}
          {epk.typeText ? <p className={styles.tipo}>{epk.typeText}</p> : null}
        </div>
      </header>

      <main>
        {paragraphs.length > 0 ? (
          <section className={cx(styles.lado, styles.bloco, styles.duas)}>
            <h2 className={styles.titulo}>{EPK_SECTION_LABELS.release}</h2>
            <div className={styles.release}>
              {paragraphs.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </div>
          </section>
        ) : null}

        {epk.videos.length > 0 || epk.photos.length > 0 ? (
          <div className={cx(styles.midia, styles.lado, styles.bloco)}>
            {epk.videos.length > 0 ? (
              <section className={styles.grupo}>
                <h2 className={styles.titulo}>{EPK_SECTION_LABELS.videos}</h2>
                {videoBlocks(epk.videos).map(({ type, videos }) => (
                  <div key={videos[0].id} className={cx(styles.videos, styles[type])}>
                    {type === "feature" ? (
                      <>
                        <EpkVideo video={videos[0]} />
                        <div className={styles.menores}>
                          {videos.slice(1).map((v) => (
                            <EpkVideo key={v.id} video={v} />
                          ))}
                        </div>
                      </>
                    ) : (
                      videos.map((v) => <EpkVideo key={v.id} video={v} />)
                    )}
                  </div>
                ))}
              </section>
            ) : null}
            {epk.photos.length > 0 ? (
              <section className={styles.grupo}>
                <h2 className={styles.titulo}>{EPK_SECTION_LABELS.fotos}</h2>
                <div className={styles.fotos}>
                  {epk.photos.map((photo, i) => (
                    // eslint-disable-next-line @next/next/no-img-element -- imagem já otimizada no envio
                    <img
                      key={photo.id}
                      src={photo.large}
                      srcSet={`${photo.small} ${EPK_IMAGE.photo.small}w, ${photo.large} ${EPK_IMAGE.photo.large}w`}
                      sizes="(max-width: 759px) 90vw, 50vw"
                      width={photo.width}
                      height={photo.height}
                      loading="lazy"
                      alt={`${band.name}, foto ${i + 1} de ${epk.photos.length}`}
                      style={{ "--estreita": narrow[i], "--larga": wide[i] } as CSSProperties}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}

        {testimonials.length > 0 ? (
          <section className={cx(styles.lado, styles.bloco, styles.duas, styles.depoimentos)}>
            <h2 className={styles.titulo}>{EPK_SECTION_LABELS.depoimentos}</h2>
            <div className={styles.falas}>
              {testimonials.map((t) => (
                <figure key={t.id} className={styles.fala}>
                  <blockquote>“{t.quote.replace(/^["“”]+|["“”]+$/g, "")}”</blockquote>
                  <figcaption>
                    <strong>{t.author}</strong>
                    {t.role}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {showBrand ? (
        <footer className={cx(styles.lado, styles.rodape)}>
          Publicado com <a href={PRODUCT_SITE_URL}>{PRODUCT_NAME}</a>
        </footer>
      ) : null}
    </div>
  );
}
