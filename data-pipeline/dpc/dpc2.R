#dpc2  ===== v2 fast =====
###[OPT] 2026-05-20 高速化バージョン (元 dpc2_2024.R から派生)
### 主な変更点:
###   1. time_hosp_list1 の rbind-in-loop を accumulator パターンに置換 (最大の高速化箇所)
###   2. 病院別 JSON 出力ループを mclapply で並列化
###   3. 疾患別 retable 出力ループを mclapply で並列化
###   4. facility 行ごとの which() 検索を match() でベクトル化
###   5. unlist(lapply(..., which())) パターンを match() でベクトル化
###   挙動は元コードと等価 (出力ファイル名 / 内容を変えない)
###   変更箇所は ###[OPT] でマーキング

library(reactablefmtr)
library(sf)
library(ggplot2)
library(leaflet)
library(htmlwidgets)
library(plotly)
library(NipponMap)
library(tidyverse)
library(ggthemes)
library(RColorBrewer)
library(parallel)
library(reactable)
library(jsonlite)
library(stringi)
library(formattable)
library(RColorBrewer)
library(digest)
set.seed(2)
library(randomcoloR)
options(mc.cores=2L)
options(scipen=999)
base_dir <- Sys.getenv("STAT_BASE_DIR", "~/Dropbox/stat/")
source(paste0(base_dir, "myfunction1.R"))
dir <- paste0(base_dir, "dpc2/")
dir_data <- paste0(dir, 'data/')
dir_out <- paste0(dir, 'out/')
dir_export <- paste0(dir, 'export/')
dir_retable <- paste0(dir_export, 'retable/')
dir_link <- paste0(dir_export, 'link/')
dir_hospital <- paste0(dir_export, 'hospital/')
dir_hospital2 <- paste0(dir_export, 'hospital2/')
dir_hospital3 <- paste0(dir_export, 'hospital3/')
dir_rank <- paste0(dir_export, 'rank/')
dir.create(dir_retable)
dir.create(dir_hospital2)
dir.create(dir_link)
dir.create(dir_rank)

setwd(dir)
options(timeout=1000)
setwd(dir)
options(stringsAsFactors=FALSE)
library(openxlsx)

options(stringsAsFactors=FALSE)

set.seed(2)
library(randomcoloR)
pal_color <- distinctColorPalette(100)
pal_json <- toJSON(pal_color, auto_unbox = TRUE, pretty= FALSE )
pal_file <- paste0(dir,  'palette.json')
write(pal_json, pal_file)

nic <- c('神経系', '眼科', '耳鼻科', '呼吸器科','循環器系', '消化器系', '整形外科', '皮膚科', '乳腺系', '内分泌代謝', '泌尿器系', '産婦人科', '血液・免疫', '新生児', '小児科', '外傷・中毒', '精神科', 'その他' )
names(nic) <- paste0('c', sprintf('%02d', 1:18))

sum1 <- function(x){
    if(all(is.na(x))){
        return(NA)
    }else{
        sum(x, na.rm=T)
    }
}
make_zain <- function(mx1, mx2){
    mx1[] <- sapply(mx1, function(x) { as.numeric(x)}); mx2[] <- sapply(mx2, function(x) { as.numeric(x)})
    mx3 <- mx1*mx2
    mx4 <- apply(mx3, 1, function(x) {sum1(as.numeric(x))})
    mx5 <- apply(mx2, 1, function(x) {sum1(as.numeric(x))})
    return(as.character(mx4/mx5))
}
format_1 <- function(x){
    if(is.na(x)){
        return(NA)
    }else{
        return(format(x, nsmall=1))
    }
}
format_y <- function(x,y){
    if(is.na(x)){
        return(NA)
    }else{
        return(format(x, nsmall=y))
    }
}

###[OPT] format_1 / format_y のベクトル化版 (lapply 経由を不要にする)
format_1_vec <- function(x){
    out <- rep(NA_character_, length(x))
    nn <- !is.na(x)
    if(any(nn)) out[nn] <- format(x[nn], nsmall = 1)
    out
}
format_y_vec <- function(x, y){
    out <- rep(NA_character_, length(x))
    nn <- !is.na(x)
    if(any(nn)) out[nn] <- format(x[nn], nsmall = y)
    out
}

time1 <- c(2024:2016)

#library("xlsx")
folders <- paste0('st', 0:2)
df1_col <- c("告示番号", "通番", "施設名")
val1 <- c("件数", "在院日数")
x0_cols <- disease1 <- hospital1 <- disease_id1 <- c()
df2_list <- NULL

base_time <- time1[1]
facility0 <-read.xlsx(xlsxFile = paste0(dir, 'facility/', base_time, '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)  ##base facility
dup_facility0_idx <- which(duplicated(facility0[,1]))
facility0 <- facility0[ !((facility0[,1] %in%  facility0[dup_facility0_idx,1]) & (facility0[,2] == "-")), ] ##facility0[,1]が重複しているのを最新だけにする。

for(i in 1:length(time1)){
    this_time1 <- time1[i]
    fc1 <- read.xlsx(xlsxFile = paste0(dir, 'facility/', this_time1, '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)
    dup_fc1_idx <- which(duplicated(fc1[,1]))
    fc1 <- fc1[ !((fc1[,1] %in%  fc1[dup_fc1_idx,1]) & (fc1[,2] == "-")), ] ##fc1[,1]が重複しているのを最新だけにする。

    if(this_time1 == base_time){
        facility0[, paste0(this_time1)] <- fc1[,1]
        facility0[, paste0(this_time1-1)] <- fc1[,2]
    }else{
        facility0[, paste0(this_time1-1)] <- '-'
        ###[OPT] for(j in 1:nrow(fc1)) ループを match() でベクトル化
        .match_idx <- match(fc1[,1], facility0[, paste0(this_time1)])
        .ok <- !is.na(.match_idx)
        facility0[.match_idx[.ok], paste0(this_time1-1)] <- fc1[.ok, 2]
    }
}
facility0 <- facility0[which(!is.na(as.numeric(facility0[,1]))), ]

##hospital id set
ref_time <- 2021:time1[1]  ###ここは2021のまま。 2021がfidの元
facility_id_df <- read.xlsx(xlsxFile = paste0(dir, 'facility/', ref_time[1], '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)
facility_id_df <- facility_id_df[which(!is.na(as.numeric(facility_id_df[,1]))), ]
facility_id_df <- facility_id_df[, 1:6]      ### ← 追加: 2024年から列数が増えたための揃え
facility_id_df$fid <- facility_id_df[,1]
facility_id_df[, paste0(ref_time[1])] <- facility_id_df[,1]
for(i in 2:length(ref_time)){
    t_ref_time <- ref_time[i]
    fc1 <- read.xlsx(xlsxFile = paste0(dir, 'facility/', t_ref_time, '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)
    fc1 <- fc1[which(!is.na(as.numeric(fc1[,1]))), ]
    fc1 <- fc1[, 1:6]                        ### ← 追加: 2024年から列数が増えたための揃え
    fc2 <- fc1[which(!is.na(as.numeric(fc1[,2]))), ]
    fc3 <- fc1[which(is.na(as.numeric(fc1[,2]))), ]
    last_fid <- facility_id_df$fid[length(facility_id_df$fid)]
    if(nchar(last_fid) == 5){
        next_fid <- "900001"
    }else{
        next_fid <- as.character(as.numeric(last_fid) + 1)
    }
    fc3$fid <- as.character(as.numeric(next_fid):(as.numeric(next_fid)+(nrow(fc3)-1)))
    other_col_fc3 <- colnames(facility_id_df)[(which(colnames(facility_id_df) == "fid")+ 1):(ncol(facility_id_df))]
    for(j in 1:length(other_col_fc3)){          ### ← 修正済み (c(1,length(...)) → 1:length(...))
        t_other_col_fc3 <- other_col_fc3[j]
        fc3[, paste0(t_other_col_fc3)] <- "-"
    }
    fc3[, paste0(t_ref_time)] <- fc3[,1]
    facility_id_df[, paste0(t_ref_time )] <- "-"
    ###[URL固定原則] パッチA: X2 で複数当たる場合は X3 (市町村番号) を tie-breaker に。
    ### X3 でも一致が無い場合は「合併で別市町村から移ってきた法人」と見なし、
    ### 新規 fid を採番して facility_id_df に追加する (旧 URL を温存)。
    .extra_fc3_rows <- list()
    for(.jj in seq_len(nrow(fc2))){
        .x2  <- fc2[.jj, 2]
        .x3v <- fc2[.jj, 3]
        .nums <- which(facility_id_df[, paste0(t_ref_time - 1)] == .x2)
        if(length(.nums) > 1){
            .by_x3 <- .nums[ facility_id_df[.nums, 3] == .x3v ]
            if(length(.by_x3) >= 1){
                .nums <- .by_x3[1]
            }else{
                .nums <- integer(0)
            }
        }
        if(length(.nums) == 1){
            facility_id_df[.nums, paste0(t_ref_time)] <- fc2[.jj, 1]
        }else if(length(.nums) == 0){
            ### X2 一致あるけど X3 で外れた合併行 → 新規採番扱い
            .new_row <- facility_id_df[1, ]; .new_row[] <- "-"
            .new_row[1, 1:6] <- as.character(fc2[.jj, 1:6])
            .extra_fc3_rows[[length(.extra_fc3_rows) + 1L]] <- .new_row
        }
    }
    if(length(.extra_fc3_rows) > 0L){
        .extra_df <- do.call(rbind, .extra_fc3_rows)
        # 新規 fid を末尾に向けて連番採番 (fc3 と同じ規則)
        .last_fid <- facility_id_df$fid[nrow(facility_id_df)]
        if(nchar(.last_fid) == 5){
            .next_fid <- 900001L + (length(fc3$fid))   # fc3 採番後を起点
        }else{
            .next_fid <- as.integer(.last_fid) + 1L + (length(fc3$fid))
        }
        .extra_df$fid <- as.character(seq.int(.next_fid, length.out = nrow(.extra_df)))
        .extra_df[, paste0(t_ref_time)] <- .extra_df[, 1]
        fc3 <- rbind(fc3, .extra_df)
    }
    colnames(fc3) <- colnames(facility_id_df)
    facility_id_df <- rbind(facility_id_df, fc3)
}
###facility_id_dfの2021をfacility0にuniqueなfidを加える。
###[URL固定原則] パッチB: (X1, X2, X3) 複合キーで照合 → 合併行も別 fid に。
###      段階的フォールバック: (X1,X2,X3) → (X1,X3) → (X1,X2) → X1
facility0$fid <- NA
.key_col   <- paste0(time1[1])
.prev_col  <- paste0(time1[1] - 1)
# (X1, X2, X3) 複合キー
.ckey_fac0_3 <- paste0(facility0[,1], "|", facility0[,2], "|", facility0[,3])
.ckey_idf_3  <- paste0(facility_id_df[, .key_col], "|",
                       facility_id_df[, .prev_col], "|",
                       facility_id_df[, 3])
.idx_fid <- match(.ckey_fac0_3, .ckey_idf_3)
# 段階1: (X1, X3) で再試行
.miss <- is.na(.idx_fid)
if(any(.miss)){
    .ckey_fac0_2 <- paste0(facility0[.miss,1], "|", facility0[.miss,3])
    .ckey_idf_2  <- paste0(facility_id_df[, .key_col], "|", facility_id_df[, 3])
    .idx_fid[.miss] <- match(.ckey_fac0_2, .ckey_idf_2)
}
# 段階2: (X1, X2)
.miss <- is.na(.idx_fid)
if(any(.miss)){
    .ckey_fac0_1 <- paste0(facility0[.miss,1], "|", facility0[.miss,2])
    .ckey_idf_1  <- paste0(facility_id_df[, .key_col], "|", facility_id_df[, .prev_col])
    .idx_fid[.miss] <- match(.ckey_fac0_1, .ckey_idf_1)
}
# 段階3: X1 単独 + 従来ヒューリスティック (col2 == "-")
.miss <- is.na(.idx_fid)
if(any(.miss)){
    .fkey      <- facility_id_df[, .key_col]
    .fdup_keys <- unique(.fkey[duplicated(.fkey)])
    .fid_clean <- facility_id_df[!(.fkey %in% .fdup_keys & facility_id_df[,2] != "-"), ]
    .idx_fb    <- match(facility0[.miss, 1], .fid_clean[, .key_col])
    facility0$fid[.miss] <- .fid_clean$fid[.idx_fb]
}
.idx_ok <- which(!is.na(.idx_fid))
facility0$fid[.idx_ok] <- facility_id_df$fid[.idx_fid[.idx_ok]]
if(any(is.na(facility0$fid))){
    print("途中で止まりました。")
}

#############################################for g 2019, 2021
for (g in 1:length(time1)){##################
    this_time1 <- time1[g]
    dir_time1 <- paste0(dir_data, this_time1, '/')
    df2 <- data.frame(NULL)
    print(this_time1)

    ###[OPT] facility 検索用 lookup を時刻ごとに事前計算 (df1 行ループの O(n^2) → O(n))
    .fac_cur_col <- facility0[, paste0(this_time1)]
    if(paste0(this_time1 - 1) %in% colnames(facility0)){
        .fac_prev_col <- facility0[, paste0(this_time1 - 1)]
    }else{
        .fac_prev_col <- rep("-", nrow(facility0))
    }
    .fac_dup_keys <- unique(.fac_cur_col[duplicated(.fac_cur_col)])
    .fac_prev_to_idx <- split(seq_len(nrow(facility0)), .fac_prev_col)

    ###[OPT] df2 を毎行 rbind するのは遅いので一旦リストに溜める
    .df2_buf <- list()
    .df2_n <- 0L

    ########################################for h st0, st1, st2
    for(h in 1:3){##########################
        this_folder1 <- folders[h]
        dir_folder1 <- paste0(dir_time1, this_folder1, '/')
        this_files <- list.files(dir_folder1)
        file_nums <- c()
        print(this_folder1)
        ####################################for i  ***.xlsx
        for(i in 1:length(this_files)){#####
            this_file1 <- this_files[i]
            x0 <- read.xlsx(xlsxFile = paste0(dir_folder1, this_file1), fillMergedCells = TRUE, colNames = FALSE)
            x0[x0== '-'] <- NA
            this_ncol <- ncol(x0); this_nrow <- nrow(x0)
            dis_col <- which(!is.na(x0[2, ]))[which(which(!is.na(x0[2, ]))>3)]
            did1 <- unique(na.omit(as.character(x0[1,dis_col])))
            dis1 <- unique(na.omit(as.character(x0[2,dis_col])))
            disease_id1 <- c(disease_id1, did1)
            disease1 <- c(disease1, dis1)
            hospital1 <- unique(as.character(na.omit(c(hospital1, unique(as.character(x0$X3[4:this_nrow]))))))
            if (length(dis_col) > 1){ dis_col_las <- c((dis_col[2:length(dis_col)]-1), this_ncol)}else{dis_col_las <- this_ncol}
            ##############################for j  180040, 180041
            for(j in 1:length(did1)){##########
                this_did1 <- did1[j]; this_dis1 <- dis1[j]
                nid1 <-  paste0('c', substring(this_did1, 1, 2))
                xf1 <- x0[,dis_col[j]:dis_col_las[j]]
                for(kk in 1:ncol(xf1)){
                    for(ll in 1:4){
                        if(is.na(xf1[ll,kk])){
                            xf1[ll,kk] <- xf1[ll,kk-1]
                        }
                    }
                }
                if(h == 1){ df1 <- x0[5:this_nrow, 1:3]}else{ df1 <- x0[6:this_nrow, 1:3] } ##df1 make
                ####kokuji match
                df1$V1 <- df1$X1
                df1$X1 <- NA
                df1$fid <- NA

                ###[OPT] 行ループの全行を match() で一気に解決し、重複時のみ which() に落とす
                .match_idx <- match(df1$V1, .fac_cur_col)
                .dup_rows <- which(df1$V1 %in% .fac_dup_keys)
                for(.k in .dup_rows){
                    numm <- which(.fac_cur_col == df1$V1[.k])
                    if(length(numm) > 1 & is.na(df1$X2[.k]) & g < length(time1)){
                        numm <- which(.fac_cur_col == df1$V1[.k] & .fac_prev_col == "-")
                    }else if(length(numm) > 1 & g < length(time1)){
                        .alt_idx <- .fac_prev_to_idx[[ as.character(df1$X2[.k]) ]]
                        if(!is.null(.alt_idx)) numm <- .alt_idx else numm <- integer(0)
                    }
                    if(length(numm) > 0){
                        .match_idx[.k] <- numm[1]
                    }else{
                        .match_idx[.k] <- NA_integer_
                    }
                }
                .has_match <- !is.na(.match_idx)
                if(any(.has_match)){
                    df1$X1[.has_match] <- facility0[.match_idx[.has_match], 1]
                    df1$fid[.has_match] <- facility0$fid[.match_idx[.has_match]]
                }
            ###############################for k　件数、在院日数
                for(k in 1:length(val1)){################
                    this_val1 <- val1[k]
                    xg1 <- xf1[, which(as.character(xf1[3,]) == this_val1)]
                    cc1 <- unlist(lapply(c('_non', '_yes', '_all'), function(x) {paste0(this_val1, x)}))
                    if(h == 1){
                        sur_num1 <- which(! as.character(xg1[4,]) %in% c('99', '97（輸血以外の再掲）', '07') )   ### 2024で新規追加の '07' は2023構造に合わせて除外
                        sur_num2 <- which(! as.character(xg1[4,]) %in% c('97（輸血以外の再掲）', '07') )         ### 同上
                        df1[, cc1[1]] <- xg1[5:this_nrow, which(as.character(xg1[4,]) == '99')]
                        if(k == 1){
                            df1[, cc1[2]] <- as.character(apply(xg1[5:this_nrow, sur_num1, drop=F], 1, function(x) { sum1(as.numeric(x)) }))
                            df1[, cc1[3]] <- as.character(apply(xg1[5:this_nrow, sur_num2, drop=F], 1, function(x) { sum1(as.numeric(x)) }))
                        }else{
                            mx1 <- xg1[5:this_nrow, sur_num1, drop=F]; mx2 <- xg2[5:this_nrow, sur_num1, drop=F]
                            df1[, cc1[2]] <- make_zain(mx1, mx2)
                            mx1 <- xg1[5:this_nrow, sur_num2, drop=F]; mx2 <- xg2[5:this_nrow, sur_num2, drop=F]
                            df1[, cc1[3]] <- make_zain(mx1, mx2)
                        }
                        sur_col1 <- as.character(xg1[4, sur_num1])
                        df1[, paste0(this_val1, c('_d97', '_d01', '_d02', '_d03', '_d04', '_d05', '_d06'))] <- as.character(NA)
                        for(l in 1:length(sur_col1)){
                            this_sur_col1 <- paste0('d', sur_col1[l])
                            df1[, paste0(this_val1, '_', this_sur_col1)] <- xg1[5:this_nrow, which(as.character(xg1[4,]) == sur_col1[l] )]
                        }
                    }else{
                        if(k == 1){
                            df1[, cc1[1]] <- as.character(apply(xg1[6:this_nrow, which(as.character(xg1[4,]) == '手術なし')], 1, function(x) { sum1(as.numeric(x)) }))
                            df1[, cc1[2]] <- as.character(apply(xg1[6:this_nrow, which(as.character(xg1[4,]) == '手術あり')], 1, function(x) { sum1(as.numeric(x)) }))
                            df1[, cc1[3]] <- as.character(apply(df1[,cc1[1:2]], 1, function(x) { sum1(as.numeric(x)) }))
                        }else{
                            mx1 <- xg1[6:this_nrow, which(as.character(xg1[4,]) == '手術なし')]; mx2 <- xg2[6:this_nrow, which(as.character(xg2[4,]) == '手術なし')]
                            df1[, cc1[1]] <- make_zain(mx1, mx2)
                            mx1 <- xg1[6:this_nrow, which(as.character(xg1[4,]) == '手術あり')]; mx2 <- xg2[6:this_nrow, which(as.character(xg2[4,]) == '手術あり')]
                            df1[, cc1[2]] <- make_zain(mx1, mx2)
                            mx1 <- xg1[6:this_nrow, ]; mx2 <- xg2[6:this_nrow, ]
                            df1[, cc1[3]] <- make_zain(mx1, mx2)
                        }
                        df1[, paste0(this_val1, c('_d97', '_d01', '_d02', '_d03', '_d04', '_d05', '_d06'))] <- as.character(NA)
                    }
                    xg2 <- xg1
                }#############################
                #########################for k
                df1$did <- this_did1; df1$dis<- this_dis1; df1$fol <- this_folder1; df1$nid <- nid1; df1$tim <- this_time1
                if(!all(is.na(df1$件数_all))){
                    ###[OPT] df2 を毎回 rbind せずバッファに溜める
                    .df2_n <- .df2_n + 1L
                    .df2_buf[[.df2_n]] <- df1
                }
            #################################
            }############################for j
        ######################################
        }################################for i
    ##########################################
    }#####################################for h
    ###[OPT] バッファをまとめて bind_rows (列違いも吸収)
    if(.df2_n > 0L){
        df2 <- dplyr::bind_rows(.df2_buf)
    }else{
        df2 <- data.frame(NULL)
    }
    rm(.df2_buf); gc()

    print(paste0(this_time1, ' disease ', length(disease1)))
    print(paste0(this_time1, ' hospital ', length(hospital1)))
    df2_file <- paste0(dir_out, this_time1, '_sum.txt')
    write.table(df2, df2_file, quote=T, row.names=F, col.names=T, sep="\t")
############
}######for g
#save.image(paste0(dir, 'save0.rdata'))
#load(paste0(dir, 'save0.rdata'))

#########
td_lt <- c ("全国", "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県")
td_et <- c("Zenkoku",  "Hokkaido",  "Aomori",    "Iwate",     "Miyagi",    "Akita",   "Yamagata",  "Fukushima", "Ibaraki",   "Tochigi",   "Gunma",  "Saitama",   "Chiba",     "Tokyo",     "Kanagawa",  "Niigata", "Toyama",    "Ishikawa",  "Fukui",     "Yamanashi", "Nagano",  "Gifu",      "Shizuoka",  "Aichi",     "Mie",       "Shiga",   "Kyoto",     "Osaka",     "Hyogo",     "Nara",      "Wakayama", "Tottori",   "Shimane",   "Okayama",   "Hiroshima", "Yamaguchi", "Tokushima", "Kagawa",    "Ehime",     "Kochi",     "Fukuoka", "Saga",   "Nagasaki",  "Kumamoto",  "Oita",      "Miyazaki", "Kagoshima", "Okinawa")
td_ft <- c(0)
td_nm <- sprintf("%02d", 0:47)
td_sq <- paste0('s', td_nm)
td_df1 <- cbind(as.data.frame(td_nm), td_lt, td_et, td_sq)
colnames(td_df1) <- c("jiscode", "td_name", "td_et", 'td_sq')
td_df1$short_name <- unlist(lapply(td_lt, function(x) {
    if(x == '全国' || x == '北海道'){
      return(x)
    }else{
      return(substring(x, 1, nchar(x)-1 ))
    }
  }))
lg1 <- list.files(paste0(base_dir, "logo/"))
td_df1$logo_url <- rep(NA, nrow(td_df1))
td_df1$logo_url <- lg1[unlist(lapply(td_df1$td_et, function(x) {
  y1 <- grep(tolower(x), lg1 )
  if(length(y1) == 0){
    return(NA )
  }else{
    return(y1)
  }
} ))]

#########
time1 <- c(2016:2024)
dg1 <- read.table(paste0(dir_out, time1[length(time1)], '_sum.txt'), header=T, sep="\t")
dg1 <- read.table(paste0(dir_out, time1[length(time1)], '_sum.txt'), header=T, sep="\t", colClasses = c(rep("character", ncol(dg1))))
did1_all <- sort(unique(dg1$did))
header_convert <- c('ll', '01', '02', '03', '04', '05', '06', '07', '97', 'on')
names(header_convert) <- c('合計', '手術(01)', '手術(02)', '手術(03)', '手術(04)', '手術(05)', '手術(06)', '手術(07)', 'その他手術','手術なし')

####################################

dg1_list <- NULL
for(g in 1:length(time1)){#####for g
    this_time1 <- time1[g]
    dg1 <- read.table(paste0(dir_out, this_time1, '_sum.txt'), header=T, sep="\t", colClasses = c(rep("character", ncol(dg1))))
    dg1_list[[g]] <- dg1
}####################for g
names(dg1_list) <- time1

category1 <-read.xlsx(xlsxFile = paste0(dir, 'category/', time1[length(time1)], '.xlsx'), sheet=3, fillMergedCells = TRUE, colNames = TRUE)
category2 <- category1[3:nrow(category1), ]
####cat list
category_list <- NULL
for(g in 1:length(time1)){
    tcat1 <- read.xlsx(xlsxFile = paste0(dir, 'category/', time1[g], '.xlsx'), sheet=3, fillMergedCells = TRUE, colNames = TRUE)
    category_list[[paste0(time1[g])]] <- tcat1
}
#######
mdc1 <- unique(category2[, c('MDC', 'MDC名称')] )
mdc1$nid <- paste0('c', mdc1$MDC)
mdc1$nic <- rep(NA, nrow(mdc1))
mdc1$nic <- unlist(lapply(mdc1$nid, function(x) { return(nic[which(names(nic) == x)]) }))

facility1 <-read.xlsx(xlsxFile = paste0(dir, 'facility/', this_time1, '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)
facility2 <- facility0
colnames(facility2)[1:ncol(facility1)] <- paste0('X', 1:ncol(facility1))
###[OPT] 2024 で新旧 kokuji が両方残るケース対策: fid 重複を解消 (X2 != "-" の行を優先)
.dup_fids_dbg <- unique(facility2$fid[duplicated(facility2$fid) & !is.na(facility2$fid)])
if(length(.dup_fids_dbg) > 0){
    print(paste0("[WARN] duplicated fid in facility2: ", length(.dup_fids_dbg), " 件 → dedup します"))
    print(facility2[facility2$fid %in% .dup_fids_dbg, c("X1","X2","X3","X4","fid")])
    facility2 <- facility2[order(facility2$fid, facility2$X2 == "-"), ]
    facility2 <- facility2[!duplicated(facility2$fid), ]
}
all_hosp <- unique(facility2$fid)
############## Here to edit facitily info
hosp_list1 <- NULL
for(g in 1:nrow(facility2)){
    hosp_list1[[g]] <- data.frame(NULL)
}
names(hosp_list1) <- all_hosp
time_hosp_list1 <- NULL  ##check 長さ？
for(g in 1:length(time1)){
    time_hosp_list1[[g]] <- hosp_list1
}
names(time_hosp_list1) <- time1

###[OPT] time_hosp_list1 への per-row rbind を回避するため、time1 ごとに sort_dg4 を溜めるバッファを用意
.time_hosp_accum <- setNames(replicate(length(time1), list(), simplify = FALSE), as.character(time1))
.time_hosp_n     <- setNames(integer(length(time1)), as.character(time1))

###[OPT] td_df1 ベース lookup: short_name → 各列の値 (ループ内で nested for を回避)
.td_short_to_idx <- setNames(seq_len(nrow(td_df1)), td_df1$short_name)

###############################################################################################
######################################## make retable _ssg.json (disease for hospital ranking)
###[OPT] 疾患ごとの retable 生成は独立処理なので mclapply で並列化
###      (副作用: time_hosp_list1 を内部で更新する処理は worker からは見えない)
###      time_hosp_list1 用 sort_dg4 蓄積は別ルートで親プロセスにて再構築するため、
###      ここでは sort_dg4 を返り値で受け取る形に変更している。
.disease_worker <- function(g){
    this_did <- did1_all[g]
    table_list <- ssg_list <- NULL
    time_list1 <- NULL
    last_df1 <- NULL
    .accum_for_hosp <- list()  # collected (time1, sort_dg4) pairs for parent rebuild
    ########################################
    for(h in 1:length(dg1_list)){##### for h
        this_time1 <- time1[h]
        dg1 <- dg1_list[[which(names(dg1_list) == this_time1)]]
        this_dg1 <- subset(dg1, dg1$did == this_did)
        this_dg2 <- subset(this_dg1, this_dg1$fol==as.character(this_dg1$fol[1]))
            if(nrow(this_dg2) == 0) next
        time_list1 <- c(time_list1, this_time1)
        this_dg3 <- this_dg2
        this_dg3$nid_name <- as.character(mdc1$MDC名称[ which(mdc1$nid==this_dg3$nid[1] ) ])
        this_dg3$kokuji <-  this_dg3$X1
        this_dg3$kokuji2 <- this_dg3$X2
        ####最新のDPC病院リストになければ削除
        ###[OPT] unlist(lapply(...))+which() を match() で置換
        .fid_idx <- match(this_dg3$fid, facility2$fid)
        this_dg3$short_name <- facility2[.fid_idx, 4]
        this_dg3 <- this_dg3[which(!is.na(this_dg3$short_name)) ,]
        ###[OPT] td_df1 の各列を short_name 経由で一括反映
        .row_idx <- .td_short_to_idx[this_dg3$short_name]
        for(.cc in seq_len(ncol(td_df1))){
            if(colnames(td_df1)[.cc] == 'short_name') next
            this_td <- colnames(td_df1)[.cc]
            this_dg3[, this_td] <- td_df1[.row_idx, .cc]
        }
        sort_dg3 <- this_dg3[order(as.numeric(this_dg3$件数_all), decreasing=TRUE), ]
        sort_dg4 <- sort_dg3[which(!is.na(sort_dg3$件数_all)) , ]
             if(nrow(sort_dg4) == 0) next
        sort_dg4$id <- 1:nrow(sort_dg4)
        sort_dg4$rank_id <-  rank(-as.numeric(sort_dg4$件数_all), ties.method='min')

        ############################# each prefecture ranking
        sort_dg4$rank_id_pre <- NA
        for(i in 2:nrow(td_df1)){
            this_num <- which(sort_dg4$td_sq == td_df1$td_sq[i])
            if(length(this_num) == 0) next
            this_y1 <- sort_dg4[this_num, ]
            sort_dg4$rank_id_pre[this_num] <-  rank(-as.numeric(this_y1$件数_all), ties.method='min')
        }

        #####################st1かst2なら、_akk以外はNAにする。
        if(sort_dg4$fol[1] != 'st0'){
            other1 <- grepl('件数_', colnames(sort_dg4)) | grepl('在院日数_', colnames(sort_dg4))
            other2 <- grepl('件数_all', colnames(sort_dg4)) | grepl('在院日数_all', colnames(sort_dg4))
            for(i in which(other1 & !other2)){
                sort_dg4[, i] <- NA
            }
        }
        #############################hospital list
        ###[OPT] per-row rbind 廃止: 親プロセスで分割するため sort_dg4 を返り値に乗せる
        .accum_for_hosp[[length(.accum_for_hosp) + 1L]] <- list(time = as.character(this_time1), df = sort_dg4)
        ##################na_col1 の前にhospital list1を作成する。
        na_col1 <- unlist(lapply(1:ncol(sort_dg4), function(x) {if(!all(is.na(sort_dg4[,x]))){return(x)}}))
        sort_dg4 <- sort_dg4[, na_col1]
        zain_col1 <- which(grepl('在院日数', colnames(sort_dg4) ))
        ###[OPT] format_1 のループを vectorize
        for(i in zain_col1){
            sort_dg4[, i] <- format_1_vec(round(as.numeric(sort_dg4[, i]), 1))
        }
        kenn_col1 <- which(grepl('件数', colnames(sort_dg4) ))
        if(any(grepl('_d97', colnames(sort_dg4)))){
            kenn_col2 <- kenn_col1[which(!grepl('_yes', colnames(sort_dg4)[kenn_col1]))]
            zain_col2 <- zain_col1[which(!grepl('_yes', colnames(sort_dg4)[zain_col1]))]
        }else{
            kenn_col2 <- kenn_col1
            zain_col2 <- zain_col1
        }
        kenn_col3 <- kenn_col2[order(colnames(sort_dg4)[kenn_col2])]
        kenn_nam2 <- unlist(lapply(kenn_col3, function(x) {y1 <- strsplit(colnames(sort_dg4)[x], "_")[[1]][2]; return( substring(y1, nchar(y1)-1, nchar(y1)) )}))
        zain_col3 <- zain_col2[order(colnames(sort_dg4)[zain_col2])]
        zain_nam2 <- unlist(lapply(zain_col3, function(x) {y1 <- strsplit(colnames(sort_dg4)[x], "_")[[1]][2]; return( substring(y1, nchar(y1)-1, nchar(y1)) )}))
        #############################
        sort_dg4[is.na(sort_dg4)] <- ''
        #############################sort dg4 make end
        ###[OPT] data 構築を lapply ベースに (per-row append 廃止)
        .rank_v <- sort_dg4$rank_id
        .pre_v  <- sort_dg4$short_name
        .x3_v   <- sort_dg4$X3
        .fid_v  <- sort_dg4$fid
        .kenn_mat <- as.matrix(sort_dg4[, kenn_col3, drop = FALSE])
        .zain_mat <- as.matrix(sort_dg4[, zain_col3, drop = FALSE])
        exJs1 <- lapply(seq_len(nrow(sort_dg4)), function(i){
            js1 <- list(ran = .rank_v[i], pre = .pre_v[i], hkj = c(.x3_v[i], .fid_v[i]))
            for(jj in seq_along(kenn_col3)){
                js1[[paste0('k', kenn_nam2[jj])]] <- .kenn_mat[i, jj]
            }
            for(jj in seq_along(zain_col3)){
                js1[[paste0('z', zain_nam2[jj])]] <- .zain_mat[i, jj]
            }
            js1
        })
        kenn_list <- zain_list <- NULL
        for(i in 1:length(kenn_col3)){
            header1 <- names(header_convert)[which(header_convert == kenn_nam2[i])]
            kenn_list <- append(kenn_list, list(list(Header = header1 , accessor = paste0('k', kenn_nam2[i])) ) )
            zain_list <- append(zain_list, list(list(Header = header1 , accessor = paste0('z', zain_nam2[i])) ) )
        }
        columns1 <- list( list(Header='順位', accessor='ran'),
                          list(Header='都道府県', accessor='pre', id='prefecture', filter='includes', disableSortBy='true', Filter='SelectColumnFilter'),
                          list(Header='病院名', accessor='hkj'),
                          list(Header='治療実績(件数)', columns=kenn_list), list(Header='在院日数(日)', columns=zain_list)
         )
        tj2 <- list(columns = columns1, data=exJs1)

        #############################summary make
      ro1 <- sort_dg4[1,]
      this_cat0 <- category_list[[paste0(this_time1)]]
      this_cat1 <- subset(this_cat0, substring(this_cat0[,1], 1,6) == as.character(ro1$did[1]))
        this_cat1_sur <- sort(unique(substring(this_cat1[,1], 9, 10)))
        ro1_list <- NULL
        for(i in 1:length(this_cat1_sur)){
            this_sur <- this_cat1_sur[i]
            sur_df1 <- subset(this_cat1, substring(this_cat1[,1], 9, 10) == this_sur )
            sur_str <- unlist(strsplit(sur_df1[1,2], '　'))
            this_sun <- sur_str[2]
            if(this_sur == '00'){grid1 <- '合計'}else if(this_sur == '99'){ grid1 <- '手術なし' }else if(this_sur == '97'){grid1 <- 'その他手術'}else{
                if(this_sur != 'xx'){
                    grid1 <- paste0('手術(', this_sur, ') ', this_sun)
                }else{
                    grid1 <- '手術なし'
                }
            }
            grid2 <- sum1(as.numeric(sur_df1[, '件数']))
            colnames(sur_df1)[which(colnames(sur_df1) == '在院日数ニッスウ')] <- '在院日数'
            sur_df2 <- sur_df1[, c('件数', '在院日数')]
            sur_df2$mean_zain <- as.numeric(sur_df2[,1])*as.numeric(sur_df2[,2])
            grid3 <- format_1(round( ( sum1(sur_df2$mean_zain)/grid2 ),1))
            ro1_list[[i]] <-  list(手術分類=grid1, 件数=grid2, 在院日数=grid3)
            ro1[, paste0('n', this_sur)] <- this_sun
        }
        ##############
        this_sur <- '00'
        sur_df1 <- this_cat1
        colnames(sur_df1)[which(colnames(sur_df1) == '在院日数ニッスウ')] <- '在院日数'
        grid1 <- '合計'
        grid2 <- sum1(as.numeric(sur_df1[, '件数']))
        sur_df2 <- sur_df1[, c('件数', '在院日数')]
        sur_df2$mean_zain <- as.numeric(sur_df2[,1])*as.numeric(sur_df2[,2])
        grid3 <- format_1(round( ( sum1(sur_df2$mean_zain)/grid2 ),1))
        ro1_list[[i+1]] <- list(手術分類=grid1, 件数=grid2, 在院日数=grid3)
        ro2 <- toJSON(ro1_list, auto_unbox = TRUE, pretty= FALSE  )

        ################ derinition
        definition1 <- NULL
        for(i in 1:ncol(sort_dg4)){
        kk1 <- as.character(sort_dg4[1, i])
        definition1 <- append(definition1, list(kk1))
        }
        names(definition1) <- colnames(sort_dg4)
        if(nrow(sort_dg4) < 3){
            top3 <- 1:nrow(sort_dg4)
        }else{
            top3 <- 1:3
        }
        if(length(top3) > 1){
            definition1$'rank123_pre' <- sort_dg4$X3[top3]
            definition1$'rank123_val' <- sort_dg4$件数_all[top3]
            definition1$'rank123_rnk' <- sort_dg4$rank_id[top3]
            definition1$'rank123_kok' <- sort_dg4$fid[top3]
        }else{
            definition1$'rank123_pre' <- list(sort_dg4$X3[top3])
            definition1$'rank123_val' <- list(sort_dg4$件数_all[top3])
            definition1$'rank123_rnk' <- list(sort_dg4$rank_id[top3])
            definition1$'rank123_kok' <- list(sort_dg4$fid[top3])
        }
            ssg_list <- list(table = tj2, summary = ro1_list, definition = definition1)
        table_list[[as.character(this_time1)]] <- list(ssg_list)
        last_df1 <- sort_dg4
     #####################
    }##########for h
    if(length(time_list1) == 0) return(list(did = this_did, hosp_accum = .accum_for_hosp))
    table_list_json <- toJSON(table_list, auto_unbox = TRUE, pretty= FALSE  )
    table_list_file <- paste0(dir_retable, ro1$did[1], '_all.json')  ## retable 2016-2021 _all.json
    write(table_list_json, table_list_file)

    ###latest ssg_list make
    time_json1 <- lapply(time_list1, function(x) {
    xx1 <- list(as.numeric(x))
    names(xx1) <- 'value'
    return(xx1)
    })
    nrow_pre <- nrow(sort_dg4)
    definition1$'time_list1' <- time_json1
    definition1$'time_min1' <- time_list1[1]
    definition1$'time_max1' <- time_list1[length(time_list1)]

    ssg_list <- list(table = tj2, summary = ro1_list, definition = definition1) ##update ssg_list latest
    ssg_list_json <- toJSON(ssg_list, auto_unbox = TRUE, pretty= FALSE  )
    ssg_list_file <- paste0(dir_retable, ro1$did[1], '_ssg.json')  ##retable _ssg.json
    write(ssg_list_json, ssg_list_file)
    list(did = ro1$did[1], hosp_accum = .accum_for_hosp)
}

###[OPT] 並列実行 (macOS fork 共有メモリで dg1_list, facility2, category_list 等を共有)
.disease_results <- mclapply(seq_along(did1_all), .disease_worker,
                             mc.cores = getOption("mc.cores", 2L),
                             mc.preschedule = TRUE)
###[OPT] エラー検出
.errs <- vapply(.disease_results, function(x) inherits(x, "try-error"), logical(1))
if(any(.errs)){
    print(.disease_results[which(.errs)])
    stop("disease worker error")
}
###[OPT] hospital 用累積を 1 度だけ rbind+split: ここが本コードの最大の高速化ポイント
for(.res in .disease_results){
    for(.pair in .res$hosp_accum){
        .tk <- .pair$time
        .time_hosp_n[.tk] <- .time_hosp_n[.tk] + 1L
        .time_hosp_accum[[.tk]][[.time_hosp_n[.tk]]] <- .pair$df
    }
}
rm(.disease_results); gc()

###[OPT] バッファを time1 ごとに bind_rows + split() で time_hosp_list1 に流し込む
for(.tk in names(.time_hosp_accum)){
    .dfs <- .time_hosp_accum[[.tk]]
    if(length(.dfs) == 0) next
    .combined <- dplyr::bind_rows(.dfs)
    if(nrow(.combined) == 0) next
    .by_hosp <- split(.combined, .combined$fid)
    .tk_idx <- which(names(time_hosp_list1) == .tk)
    .name_to_idx <- setNames(seq_along(time_hosp_list1[[.tk_idx]]),
                             names(time_hosp_list1[[.tk_idx]]))
    for(.h in names(.by_hosp)){
        .hi <- .name_to_idx[.h]
        if(!is.na(.hi)){
            time_hosp_list1[[.tk_idx]][[.hi]] <- .by_hosp[[.h]]
        }
    }
}
rm(.time_hosp_accum, .time_hosp_n); gc()

#save.image(paste0(dir, 'save1.rdata'))
#load(paste0(dir, 'save1.rdata'))
#########################################
############## path for ssg getstatic path disease
dg_ref <- unique(dg1[, c('did', 'dis', 'nid')])
this_time1 <- time1[length(time1)]

category1 <-read.xlsx(xlsxFile = paste0(dir, 'category/', this_time1, '.xlsx'), sheet=3, fillMergedCells = TRUE, colNames = TRUE)
category2 <- category1[3:nrow(category1), ]
mdc1 <- unique(category2[, c('MDC', 'MDC名称')] )
mdc1$nid <- paste0('c', mdc1$MDC)
num11 <- unlist(lapply(dg_ref$nid, function(x) {return(which(mdc1$nid == x)) } ) )
mdc1$nic <- rep(NA, nrow(mdc1))
mdc1$nic <- unlist(lapply(mdc1$nid, function(x) { return(nic[which(names(nic) == x)]) }))

dg_ref$nic <- mdc1$nic[num11]
dg_ref$nis <- mdc1$MDC名称[num11]

all_files <- list.files(dir_retable)
all_did <- sort(unique(substring(all_files, 1,6)))
all_sq <- td_df1$td_sq
all_sq[which(all_sq== 's00')] <- ''

###########Integrate DPC and ICD-10 using bonetech and ICD-10
###########随時更新が必要？
library(rvest)
dpc_html <- read_html("https://bone.jp/dpc/icd24.html")
dpc_table <- dpc_html %>% html_elements(css="#icd10-dpc6")
dpc_df <- data.frame(NULL)
for(i in 1:length(dpc_table)){
    t_dpc <- dpc_table[i] %>% html_table()
    t_dp2 <- as.data.frame(t_dpc)
    dpc_df <- rbind(dpc_df, t_dp2)
}
dpc_df$did <- unlist(lapply(dpc_df$DPC傷病分類.DPC6桁., function(x){
    return(unlist(strsplit(x, " "))[1])
    }))
###[OPT] subset を毎回呼ぶのを避けるため split で索引化
.dpc_by_did <- split(dpc_df$ICD.10, dpc_df$did)
dg_ref$icd10 <- vapply(dg_ref$did, function(x){
    y1 <- .dpc_by_did[[x]]
    if(is.null(y1)) "" else paste(unique(y1), collapse=", ")
}, character(1))
#############標準病名マスター
###https://shinryohoshu.mhlw.go.jp/shinryohoshu/standardMenu/doStandardMasterBz;jsessionid=CCD5446DF18FEBE53C6DFD88FDFB368F
###傷病名マスターから
icd_file <- paste0(dir_data, "b_20260101.txt")
icd_line <-  readLines(icd_file, encoding="utf-8")
icd_csv <- read.csv(icd_file, fileEncoding="shift-jis")

###[OPT] subset を毎回呼ぶのを避けるため lookup を事前構築
###[FIX 2026] 年版で X.3 / X.4 列がシフトするので、ICD-10 パターン (例: A000) を
###            含む列を動的検出して上位 2 列を使う
.icd_pat <- "^[A-Z][0-9]{2}[0-9]?$"
.icd_col_counts <- sapply(names(icd_csv), function(nm){
    sum(grepl(.icd_pat, as.character(icd_csv[[nm]])), na.rm = TRUE)
})
.icd_cols <- names(sort(.icd_col_counts[.icd_col_counts > 100], decreasing = TRUE))
if(length(.icd_cols) < 2){
    stop("ICD-10 を含む列が 2 つ未満です。icd_csv の構造を確認してください。")
}
.icd_cols <- .icd_cols[1:2]
cat(sprintf("[info] ICD-10 列を検出: %s\n", paste(.icd_cols, collapse=", ")))
.icd_by_3 <- split(icd_csv$X...未コード化傷病名..., icd_csv[[.icd_cols[1]]])
.icd_by_4 <- split(icd_csv$X...未コード化傷病名..., icd_csv[[.icd_cols[2]]])
dg_ref$icdis <- vapply(dg_ref$icd10, function(x){
    y1 <- unlist(strsplit(x, ", "))
    if(length(y1) == 0) return("")
    y4 <- unlist(c(.icd_by_3[y1], .icd_by_4[y1]))
    paste(unique(y4), collapse="、")
}, character(1))

####################################
########2024/03/08 additional disease_ssg_list2.json
scrapeWeb <- FALSE
#scrapeWeb <- TRUE
dis2_df <- data.frame(NULL)
if(scrapeWeb){
    kurl <- "https://caloo.jp/achievements/"
    html1 <- read_html(kurl)
    tbl <- html_elements(html1, css = "#main750 > section > section")
    for(i in 1:length(tbl)){
        t_tbl <- tbl[i]
        t_tb2 <- html_elements(t_tbl, css = "ul a")
        dcat  <- t_tbl %>% html_elements(css = "h2")  %>% html_text()
        for(j in 1:length(t_tb2)){
            t_tb3 <- t_tb2[j]
            kur2 <- t_tb3 %>% html_attr("href")
            tryCatch({
                html2 <- read_html(paste0("https://caloo.jp/", kur2))
                dex2 <- html2 %>% html_elements(css = "#main750 > section > section > p > a") %>% html_text()
                if(length(dex2) > 1){
                    dex3 <- paste(dex2, collapse = ", ")   ###[FIX] collpase → collapse タイポ修正
                }else{
                    dex3 <- dex2
                }
                if(length(dex2) == 0 ) next
                dexs0 <- html2 %>% html_elements(css = "#main750 > section > section > table > caption") %>% html_text()
                dexs1 <- gsub("上記病気名に含まれる病気：", "", dexs0)
                dext <- t_tb3 %>% html_text()
                dis2_d2 <- data.frame(dcat = dcat, kurl = kur2, dext = dext, dex2 = dex3, dexs = dexs1)
                dis2_df <- rbind(dis2_df, dis2_d2)
                print(dext)
                Sys.sleep(0.2)
            }, error = function(e){
                print(paste0("Error with ", kur2))
            })
        }
    }
    dis2_d3 <- unique(dis2_df)
    dis2_d4 <- dis2_d3[which(dis2_d3$dex2 %in% dg_ref$dis), ]
    dis2_d4$disd <- unlist(lapply(dis2_d4$dex2, function(x) {
            return(dg_ref$did[which(dg_ref$dis == x)])
        }))
    dis2_d4_file <- paste0(dir_export, "disease_name.txt")
    write.table(dis2_d4, dis2_d4_file, quote=T, row.names=F, col.names=T, sep="\t")
} #######scrapeWeb
##################
dism_df_file <- paste0(dir_export, "disease_name_modified.tsv")
dism_df <- read.table(dism_df_file , header=T, sep="\t")
###[OPT] match() でベクトル化
.dis_to_idx <- match(dism_df$dex2, dg_ref$dis)
dism_df$disd  <- dg_ref$did[.dis_to_idx]
dism_df$icdis <- dg_ref$icdis[.dis_to_idx]
dism_df$dhsh  <- vapply(dism_df$dext, function(x){ digest(x, algo = "md5", serialize = FALSE) }, character(1))
##################
###[OPT] for(i in 1:nrow(dism_df)) + append を lapply 化
alternativeLs <- lapply(seq_len(nrow(dism_df)), function(i){
    t_dism_df <- dism_df[i, ]
    if(is.na(t_dism_df$disd)) return(NULL)
    list(params = list(did = t_dism_df$disd, dis = t_dism_df$dex2, dcat = t_dism_df$dcat,
                       dext = t_dism_df$dext, dhsh = t_dism_df$dhsh, icdis = t_dism_df$icdis))
})
alternativeLs <- alternativeLs[!vapply(alternativeLs, is.null, logical(1))]
alternativeLs_json <- toJSON(alternativeLs, auto_unbox = TRUE, pretty= FALSE  )
alternativeLs_file <- paste0(dir_link, 'dpc_alternative_path.json')
write(alternativeLs_json, alternativeLs_file)
###########################################
###################dpc_ssg_list.json
all_list <- NULL
one_list <- NULL
nls1 <- c('kll', 'kes', 'kon', 'zll', 'zes', 'zon')
###[OPT] category2 を did でグループ化
.cat_did_key <- substring(category2[,1], 1, 6)
.cat_by_did  <- split(seq_len(nrow(category2)), .cat_did_key)
for(i in 1:length(all_did)){
    this_did <- all_did[i]
    this_row <- which(dg_ref$did == this_did)
    if(length(dg_ref$dis[this_row])==0) next #最新年度にdidがない場合はスキップ。
    two_list <-list(did = this_did, dis = dg_ref$dis[this_row], di2 = c(dg_ref$dis[this_row], this_did), nid = dg_ref$nid[this_row], nis = dg_ref$nis[this_row], nic = dg_ref$nic[this_row], icd = dg_ref$icdis[this_row] )

    ###[OPT] subset を index lookup に置換
    .cat_idx_for_did <- .cat_by_did[[this_did]]
    if(is.null(.cat_idx_for_did)){
        this_cat1 <- category2[integer(0), , drop=FALSE]
    }else{
        this_cat1 <- category2[.cat_idx_for_did, , drop=FALSE]
    }
    this_cat1_sur <- sort(unique(substring(this_cat1[,1], 9, 10)))
    add_list <- NULL
    for(j in 1:length(nls1)){
        add_list[[j]] <- ''
    }
    names(add_list) <- nls1
    add_list[['kll']] <- sum1(as.numeric( this_cat1[, '件数'] ))
    sur_df2 <- this_cat1[, c('件数', '在院日数ニッスウ')]
    sur_df2$mean_zain <- as.numeric(sur_df2[,1])*as.numeric(sur_df2[,2])
    add_list[['zll']] <- format_1(round( ( sum1(sur_df2$mean_zain)/add_list[['kll']] ),1) )
    if(any(grepl('99', this_cat1_sur))){
        this_cat2 <- subset(this_cat1, substring(this_cat1[,1], 9, 10) != '99' )
        add_list[['kes']] <- sum1(as.numeric( this_cat2[, '件数'] ))
        sur_df2 <- this_cat2[, c('件数', '在院日数ニッスウ')]
        sur_df2$mean_zain <- as.numeric(sur_df2[,1])*as.numeric(sur_df2[,2])
        add_list[['zes']] <- format_1(round( ( sum1(sur_df2$mean_zain)/add_list[['kes']] ),1) )
        this_cat2 <- subset(this_cat1, substring(this_cat1[,1], 9, 10) == '99' )
        add_list[['kon']] <- sum1(as.numeric( this_cat2[, '件数'] ))
        sur_df2 <- this_cat2[, c('件数', '在院日数ニッスウ')]
        sur_df2$mean_zain <- as.numeric(sur_df2[,1])*as.numeric(sur_df2[,2])
        add_list[['zon']] <- format_1(round( ( sum1(sur_df2$mean_zain)/add_list[['kon']] ),1) )
    }

    thr_list <- list(append(two_list, add_list) )
    names(thr_list) <- 'params'

    one_list <- append(one_list, list(thr_list))
}

one_list_kes <- as.numeric(unlist(lapply(one_list, function(x) {return(x$params$kes)})))
one_list_kes[which(is.na(one_list_kes))] <- 0
one_list_kes_order <- rev(order(one_list_kes))

one_list_order <- lapply(one_list_kes_order, function(x){return(one_list[[x]])})

one_list_order_json <- toJSON(one_list_order, auto_unbox = TRUE, pretty= FALSE  )
one_list_order_file <- paste0(dir_link, 'dpc_ssg_list2.json')
write(one_list_order_json, one_list_order_file)
###############################################
###########################################
####################hospital list make
category1 <-read.xlsx(xlsxFile = paste0(dir, 'category/', this_time1, '.xlsx'), sheet=3, fillMergedCells = TRUE, colNames = TRUE)
category2 <- category1[3:nrow(category1), ]
mdc1 <- unique(category2[, c('MDC', 'MDC名称')] )
mdc1$nid <- paste0('c', mdc1$MDC)
num11 <- unlist(lapply(dg_ref$nid, function(x) {return(which(mdc1$nid == x)) } ) )
nic <- c('神経系', '眼科', '耳鼻科', '呼吸器系','循環器系', '消化器系', '整形外科', '皮膚科', '乳腺系', '内分泌系', '泌尿器系', '産婦人科', '血液系', '新生児', '小児科', '外傷など', '精神科', 'その他' )
names(nic) <- paste0('c', sprintf('%02d', 1:18))
mdc1$nic <- rep(NA, nrow(mdc1))
mdc1$nic <- unlist(lapply(mdc1$nid, function(x) { return(nic[which(names(nic) == x)]) }))

time2 <- names(time_hosp_list1)
hosp2 <- names(time_hosp_list1[[length(time2)]])

#######################hospital info
this_time1 <- time1[length(time1)]
dg1 <- read.table(paste0(dir_out, this_time1, '_sum.txt'), header=T, sep="\t", colClasses = c(rep("character", ncol(dg1))))
dg_ref1 <- unique(dg1[, c('X1', 'X3', 'fid')])
dg_ref1$kokuji <- dg_ref1$X1
time2 <- names(time_hosp_list1)
lss1 <- NULL

dg_ref2 <- subset(dg_ref1, dg_ref1$fid %in% hosp2)
###[OPT] unlist(lapply(..., which())) を match() でベクトル化
.fid_idx <- match(dg_ref2$fid, facility2$fid)
dg_ref2$short_name <- facility1[.fid_idx, 4]

###[OPT] td_df1 の列を short_name 経由で一括反映
.row_idx <- .td_short_to_idx[dg_ref2$short_name]
for(i in 1:ncol(td_df1)){
    if(colnames(td_df1)[i] == 'short_name') next
    this_td <- colnames(td_df1)[i]
    dg_ref2[, this_td] <- td_df1[.row_idx, i]
}

lss1 <- NULL
dg_ref3 <- dg_ref2[order(dg_ref2$td_sq),]

###[OPT] match() でベクトル化
numh <- match(dg_ref3$fid, facility2$fid)
bb1 <- c('sts',  'dpi', 'dpb', 'dpk', 'dpp', 'bre', 'bti', 'bps', 'bry',  'bke', 'bll', 'tst' )
names(bb1) <- c('X3',     'X6',   'X7',  'X8',  'X9', 'X10', 'X11',  'X12', 'X13', 'X14', 'X15', 'X16'  )

#####ee1
bed_columns <- list(
        list(Header= '順位', accessor= 'bnk' ),list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list (Header = '病床数(ベッド数)', columns = list(list( Header= '総病床', accessor= 'bll' ), list( Header= 'DPC病床', accessor= 'dpb' ), list( Header= 'リハビリ', accessor= 'bre' ), list( Header= '地域包括', accessor= 'bti' ), list( Header= '精神科', accessor= 'bps' ), list( Header= '療養', accessor= 'bry' ), list( Header= '結核', accessor= 'bke' ) )))
ambulance_columns <-   list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "救急車搬送による入院", columns = list(list(Header = "月平均数", accessor = "amn"), list(Header = "割合", accessor = "amr") ) ) )
emergent_columns <-     list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "予定外入院", columns = list(list(Header = "月平均数", accessor = "e1n"), list(Header = "割合", accessor = "e1r") ) ),
        list(Header = "救急医療入院", columns = list(list(Header = "月平均数", accessor = "e2n"), list(Header = "割合", accessor = "e2r") ) ) )
outcome_columns <- list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "退院時転帰", columns = list(list(Header = "治癒・軽快", accessor = "o01"), list(Header = "寛解", accessor = "o02"), list(Header = "不変", accessor = "o03"), list(Header = "増悪", accessor = "o04"), list(Header = "医療資源病名による死亡", accessor = "o05"), list(Header = "医療資源病名以外の死亡", accessor = "o06"), list(Header = "その他", accessor = "o07") ) ) )
readmission_columns  <- list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "再入院率", columns = list(list(Header = "全て", accessor = "r01"), list(Header = "同一疾患・4週以内", accessor = "r02"), list(Header = "同一疾患・4週超", accessor = "r03"), list(Header = "別疾患・4週以内", accessor = "r04"), list(Header = "別疾患・4週超", accessor = "r05") ) ) )
referrel_columns  <- list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "他院よりの紹介による入院", columns = list(list(Header = "月平均数", accessor = "rfn"), list(Header = "割合", accessor = "rfr") ) ) )
route_columns  <- list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "入院経路の割合", columns = list(list(Header = "家庭", accessor = "h01"), list(Header = "転院", accessor = "h02"), list(Header = "介護・福祉施設", accessor = "h03"), list(Header = "院内出生", accessor = "h04"), list(Header = "その他", accessor = "h05") ) ) )
discharge_columns  <- list(
        list(Header= '都道府県', accessor= 'shn' ),list(Header= '病院名', accessor= 'hs2' ),
        list(Header = "退院先の割合", columns = list(list(Header = "家庭・当院通院", accessor = "d01"), list(Header = "家庭・他院通院", accessor = "d02"), list(Header = "家庭・その他", accessor = "d03"), list(Header = "転院", accessor = "d04"), list(Header = "介護老人保健施設", accessor = "d05"), list(Header = "介護老人福祉施設", accessor = "d06"), list(Header = "有料老人ホーム等", accessor = "d07"), list(Header = "死亡・終了", accessor = "d08"), list(Header = "その他", accessor = "d09") ) ) )
ee1 <- list(list(mdc = "ambulance",     rank="desc",    dir = "ambulance",   columns = ambulance_columns,   mdn = "救急車搬送による入院数" , col = c('amn', 'amr'), name = c("救急車による搬送.１カ月当たりの数", "救急車による搬送の率"), nsmall=c(1,1), multi = c(1,100), colnum = 0, sheet = 1),
            list(mdc = "emergent",      rank="desc",    dir = "emergent",    columns = emergent_columns,    mdn = "予定外・救急入院数",  col = c('e1n', 'e1r', 'e2n', 'e2r'), name=c("予定外入院.1カ月当たりの数", "予定外入院の率", "救急医療入院.１カ月当たりの数", "救急医療入院の率"), nsmall=c(1,1,1,1), multi = c(1,100,1,100), colnum = 0, sheet = 1),
            list(mdc = "outcome",       rank="flat",    dir = "outcome",     columns = outcome_columns,     mdn = "退院時転帰", col = c('o01', 'o02', 'o03', 'o04', 'o05', 'o06', 'o07'), name = c("治癒・軽快", "寛解", "不変", "増悪", "医療資源を最も投入した\r\n傷病による死亡", "医療資源を最も投入した\r\n傷病以外による死亡", "その他"), nsmall=rep(2,7), multi = rep(100,7),  colnum = 1, sheet = 1),
            list(mdc = "readmission",   rank="desc",    dir = "readmission", columns = readmission_columns, mdn = "再入院の状況", col = c('r01', 'r02', 'r03', 'r04', 'r05'), name = c("再入院", "同一疾患での4週間以内の再入院シッカンイナイサイニュウイン", "同一疾患での4週間を超えての再入院シッカンコサイニュウイン", "同一疾患での4週間以降の再入院シッカンイコウサイニュウイン", "異なる疾患での4週間以内の再入院シッカンイナイサイニュウイン", "異なる疾患での4週間を超えての再入院シッカンコサイニュウイン", "異なる疾患での4週間以降の再入院シッカンイコウサイニュウイン"), nsmall=rep(2,5), multi = rep(100,5), colnum = 1 , sheet = 2),
            list(mdc = "referrel",      rank="desc",    dir = "referrel",    columns = referrel_columns,    mdn = "他院よりの紹介入院数", col = c('rfn', 'rfr'), name = c("他院よりの紹介あり.１カ月当たりの数", "他院よりの紹介ありの率"), nsmall=c(1,1), multi = c(1,100), colnum = 0, sheet = 1 ),
            list(mdc = "route",         rank="flat",    dir = "route",       columns = route_columns,       mdn = "入院経路", col = c('h01', 'h02', 'h03', 'h04', 'h05'), name = c("家庭からの入院", "他の病院・診療所の病棟からの転院", "介護施設・福祉施設に入所中", "院内で出生", "その他"), nsmall=rep(2,5), multi = rep(100,5), colnum = 1, sheet = 1 ),
            list(mdc = "discharge",     rank="flat",    dir = "route",       columns = discharge_columns,   mdn = "退院先", col = c('d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09'), name = c("家庭への退院（当院に通院）", "家庭への退院（他院への通院）", "家庭への退院（その他）", "他の病院・診療所への転院", "介護老人保健施設に入所", "介護老人福祉施設に入所", "社会福祉施設、有料老人ホーム等に入所", "終了（死亡等）", "その他"), nsmall=rep(2,9), multi = rep(100,9), colnum = 1, sheet = 2 )
                        )
###########
facility_list <- info_list <-  NULL
for(g in 1:length(time2)){
    tfac1 <- read.xlsx(xlsxFile = paste0(dir, 'facility/', time2[g], '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)
    if(ncol(tfac1) == 15){
        tfac1 <- cbind(tfac1[, 1:3], NA, tfac1[, 4:ncol(tfac1)])
    }
    colnames(tfac1) <- paste0('X', 1:ncol(tfac1))
    tfac1  <- tfac1[which(!is.na(as.numeric(tfac1$X1))), ]
    tfac1$fid <- NA
    ###[OPT] for(h in 1:nrow(tfac1)) を match() ベースで一気に解決
    .cur_col <- facility2[, paste0(time2[g])]
    .match_idx <- match(tfac1$X1, .cur_col)
    .dup_keys  <- unique(.cur_col[duplicated(.cur_col)])
    .dup_rows <- which(tfac1$X1 %in% .dup_keys)
    for(.hh in .dup_rows){
        t_num <- which(tfac1$X1[.hh] == .cur_col)
        if(length(t_num) > 1 && g > 1){
            t_num <- which(tfac1$X1[.hh] == .cur_col &
                           tfac1$X2[.hh] == facility2[, paste0(as.numeric(time2[g]) - 1)])
        }
        if(length(t_num) > 0) .match_idx[.hh] <- t_num[1]
    }
    .ok <- !is.na(.match_idx)
    tfac1$fid[.ok] <- facility2$fid[.match_idx[.ok]]

    facility_list[[paste0(time2[g])]] <- tfac1
    ############################################
    #################Integrate Other Information
    info_lis0 <- NULL
    apn_ls <- NULL
    for(h in 1:length(ee1)){
        this_ee1 <- ee1[[h]]
        ambu1  <- read.xlsx(xlsxFile = paste0(dir, this_ee1$dir, '/', time2[g], '.xlsx'), fillMergedCells = TRUE, colNames = TRUE, sheet = this_ee1$sheet)
        if(this_ee1$colnum > 0){
            colnames(ambu1) <- ambu1[this_ee1$colnum, ]
        }
        ambu1  <- ambu1[which(!is.na(as.numeric(ambu1$告示番号))), ]
        ambu1_col <- this_ee1$name
        last_ambu1 <- unlist(lapply(ambu1_col, function(x) { y <- which(colnames(ambu1) %in% x) ; return(y[length(y)]) }))
        for(i in 1:length(last_ambu1)){
            ambu1[, last_ambu1[i]] <- as.numeric(ambu1[, last_ambu1[i]])
        }
        ambu1 <- ambu1[, c(1:3, last_ambu1)]
        colnames(ambu1) <- c("X1", "X2", "X5", this_ee1$col )
        if(this_ee1$mdc == "ambulance"){
            apn_ls <- append(apn_ls, list(round((ambu1$amn/ambu1$amr))))
        }else if(this_ee1$mdc == "emergent"){
            apn_ls <- append(apn_ls, list(round((ambu1$e1n/ambu1$e1r))))
            apn_ls <- append(apn_ls, list(round((ambu1$e2n/ambu1$e2r))))
        }else if(this_ee1$mdc == "referrel"){
            apn_ls <- append(apn_ls, list(round((ambu1$rfn/ambu1$rfr))))
        }

        ###[OPT] format_y を vectorize
        for(i in 1:length(this_ee1$col)){
            ambu1[, this_ee1$col[i]] <- format_y_vec(round(ambu1[, this_ee1$col[i]]*this_ee1$multi[i], this_ee1$nsmall[i]), this_ee1$nsmall[i])
        }
        ambu1$fid <- NA
        ###[OPT] for(i in 1:nrow(ambu1)) を match() ベースで一気に解決
        .cur_col <- facility2[, paste0(time2[g])]
        .match_idx <- match(ambu1$X1, .cur_col)
        .dup_keys  <- unique(.cur_col[duplicated(.cur_col)])
        .dup_rows <- which(ambu1$X1 %in% .dup_keys)
        for(.ii in .dup_rows){
            t_num <- which(ambu1$X1[.ii] == .cur_col)
            if(length(t_num) > 1 && g > 1){
                t_num <- which(ambu1$X1[.ii] == .cur_col &
                               ambu1$X2[.ii] == facility2[, paste0(as.numeric(time2[g]) - 1)])
            }
            if(length(t_num) > 0) .match_idx[.ii] <- t_num[1]
        }
        .ok <- !is.na(.match_idx)
        ambu1$fid[.ok] <- facility2$fid[.match_idx[.ok]]

        info_lis0 <- append(info_lis0, list(ambu1))
    }
    ####
    names(info_lis0) <- c(unlist(lapply(ee1, function(x) { return(x$dir)})))
    ###apn_ls sum
    apn_vec <- rep(NA, length(apn_ls[[1]]))
    for(h in 1:length(apn_ls)){
        t_apn_ls <- apn_ls[[h]]
        apn_vec[which(is.na(apn_vec))] <- t_apn_ls[which(is.na(apn_vec))]
    }
    apn_vec[which(is.na(apn_vec))] <- ""
    info_lis0$ambulance$apn <- apn_vec
    ######
    info_list <- append(info_list, list(info_lis0))
}
names(info_list) <- time2
########################KOKUJI REFERENCE
kokuji_ref <- as.data.frame(matrix("-", nrow(facility_list[[as.character(time2[length(time2)])]]), length(time2) ))
colnames(kokuji_ref) <- time2
kokuji_ref[, time2[length(time2)]] <- facility_list[[as.character(time2[length(time2)])]]$X1
kokuji_ref[, time2[length(time2)-1]] <- facility_list[[as.character(time2[length(time2)])]]$X2
for(i in (length(time2)-1):2){
    t_time2 <- time2[i]
    p_time2 <- time2[i-1]
    t_fac1 <- facility_list[[as.character(time2[i])]]
    ###[OPT] unlist(lapply(...)) を vectorized match() + 重複時 fallback で置換
    .keys <- kokuji_ref[, t_time2]
    .matched <- match(.keys, t_fac1$X1)
    .dup_keys <- unique(t_fac1$X1[duplicated(t_fac1$X1)])
    .out <- ifelse(.keys == "-", "-", t_fac1$X2[.matched])
    .dup_rows <- which(.keys %in% .dup_keys)
    for(.k in .dup_rows){
        if(.keys[.k] == "-") next
        y1 <- which(t_fac1$X1 == .keys[.k])
        if(length(y1) == 1){
            .out[.k] <- t_fac1$X2[y1]
        }else{
            t_fac1_sub2 <- t_fac1[y1, , drop = FALSE]
            t_fac1_sub2 <- subset(t_fac1_sub2, t_fac1_sub2$X2 == "-")
            .out[.k] <- t_fac1_sub2$X2
        }
    }
    kokuji_ref[, p_time2] <- .out
}


for(i in 1:ncol(td_df1)){
    kokuji_ref[, colnames(td_df1)[i]] <- NA
}
kokuji_ref$short_name <- facility_list[[as.character(time2[length(time2)])]]$X4
kokuji_ref$X3 <- facility_list[[as.character(time2[length(time2)])]]$X5
kokuji_ref$shi_code <- facility_list[[as.character(time2[length(time2)])]]$X3
###[OPT] td_df1 列をまとめて match() で反映
.kr_row_idx <- .td_short_to_idx[kokuji_ref$short_name]
for(j in 1:ncol(td_df1)){
    kokuji_ref[, colnames(td_df1)[j]] <- td_df1[.kr_row_idx, j]
}
kokuji_ref$fid <- NA
###[OPT] for(h in 1:nrow(kokuji_ref)) を match() ベースで一気に解決
.t_time2_last <- paste0(time2[length(time2)])
.cur_col2 <- facility2[, .t_time2_last]
.match_idx <- match(kokuji_ref[, .t_time2_last], .cur_col2)
.dup_keys  <- unique(.cur_col2[duplicated(.cur_col2)])
.dup_rows <- which(kokuji_ref[, .t_time2_last] %in% .dup_keys)
for(.hh in .dup_rows){
    t_num <- which(kokuji_ref[.hh, .t_time2_last] == .cur_col2)
    if(length(t_num) > 1){
        t_num <- which(kokuji_ref[.hh, .t_time2_last] == .cur_col2 &
                       kokuji_ref[.hh, paste0(as.numeric(time2[length(time2)]) - 1)] ==
                       facility2[, paste0(as.numeric(time2[length(time2)]) - 1)])
    }
    if(length(t_num) > 0) .match_idx[.hh] <- t_num[1]
}
.ok <- !is.na(.match_idx)
kokuji_ref$fid[.ok] <- facility2$fid[.match_idx[.ok]]
################################
######additional analysis hospital ranking additional info
#save.image(paste0(dir, 'save3.rdata'))
#load(paste0(dir, 'save3.rdata'))
iryoken <- read.xlsx(xlsxFile = paste0(dir_data, 'iryoken.xlsx'), fillMergedCells = TRUE, colNames = TRUE)  ##base facility
colnames(iryoken) <- paste0('X', 1:ncol(iryoken))
iryoken1 <- iryoken[3:nrow(iryoken),]
iryoken1[] <- sapply(iryoken1, function(x) {gsub("　", "", x)})

kokuji_ref$shi_name <- kokuji_ref$niji_code <- kokuji_ref$niji_name <- NA
###[OPT] for(i in 1:nrow(iryoken1)) を match() で
.shi_idx <- match(kokuji_ref$shi_code, iryoken1$X5)
.ok <- !is.na(.shi_idx)
kokuji_ref$shi_name[.ok] <- iryoken1$X6[.shi_idx[.ok]]
kokuji_ref$niji_code[.ok] <- iryoken1$X3[.shi_idx[.ok]]
kokuji_ref$niji_name[.ok] <- iryoken1$X4[.shi_idx[.ok]]

for(i in 1:length(time1)){
    this_time1 <- time1[i]
    this_facility1 <- facility_list[[paste0(this_time1)]]
    this_dgg1 <- dg_ref2[order(dg_ref2$td_sq),]
    ###[OPT] which(... ==) を match() で
    .stc_idx <- match(this_dgg1$kokuji, this_facility1$kokuji0)
    this_dgg1$stc <- this_facility1[.stc_idx, 3]
    .iryo_idx <- match(this_dgg1$stc, iryoken1$X5)
    this_dgg1$ntc <- iryoken1$X6[.iryo_idx]
    this_dgg1$ntn <- iryoken1$X4[.iryo_idx]
    this_dgg1$stn <- iryoken1$X3[.iryo_idx]
    numh <- match(this_dgg1$fid, this_facility1$fid)
    bb1 <- c('sts',  'dpi', 'dpb', 'dpk', 'dpp', 'bre', 'bti', 'bps', 'bry',  'bke', 'bll', 'tst' )
    names(bb1) <- c('X3',     'X6',   'X7',  'X8',  'X9', 'X10', 'X11',  'X12', 'X13', 'X14', 'X15', 'X16'  )
    for(j in 1:length(bb1)){
        this_dgg1[, bb1[j]] <- this_facility1[, names(bb1)[j]][numh]
    }
    this_dgg1$bnk <- round(rank(-as.numeric(unlist(this_dgg1$bll)), ties.method='min') )
    ###mdc_patient
    this_mdc_patient0 <- read.xlsx(xlsxFile = paste0(dir, 'mdc_patient/', this_time1, '.xlsx'), fillMergedCells = TRUE, colNames = TRUE)  ##base facility
    this_mdc_patient1 <- data.frame(NULL)

    ###[OPT] rbind in loop を bind_rows に
    .mp_buf <- list()
    for(j in 2*(1:((nrow(this_mdc_patient0)%/%2-1) ) )+1 ){
        tmp1 <- this_mdc_patient0[c(j,j+1),]
        colnames(tmp1) <- paste0('X', 1:ncol(tmp1))
        tmp2 <- tmp1[1, c(1:4)]
        tmp3 <- tmp1[, c(5:ncol(tmp1))]
        tmp3[] <- sapply(tmp3, as.numeric)
        tmp_all <- as.data.frame(t(apply(tmp3, 2, function(x) { sum(as.numeric(x), na.rm=T)})))
                all_col <- paste0('all', sprintf('%02s', 1:length(tmp_all))); yes_col <- paste0('yes', sprintf('%02s', 1:length(tmp_all))) ; non_col <- paste0('non', sprintf('%02s', 1:length(tmp_all)))
        colnames(tmp_all) <- all_col
        tmp_yes <- tmp3[2,]; colnames(tmp_yes) <- yes_col
        tmp_non <- tmp3[1,]; colnames(tmp_non) <- non_col
        .mp_buf[[length(.mp_buf) + 1L]] <- cbind(tmp2, tmp_all, tmp_yes, tmp_non)
    }
    this_mdc_patient1 <- dplyr::bind_rows(.mp_buf)
    numh <- match(this_dgg1$fid, this_mdc_patient1$fid)
    bb1 <- c(all_col, yes_col, non_col)
    names(bb1) <- bb1
    for(j in 1:length(bb1)){
        this_dgg1[, bb1[j]] <- this_mdc_patient1[, names(bb1)[j]][numh]
    }
    this_dgg1$dpp <- format_1_vec(round(as.numeric(this_dgg1$dpp)*100, 1))
    ####mdc_patient_proportion
    this_mdc_proportion0 <- read.xlsx(xlsxFile = paste0(dir, 'mdc_patient/', this_time1, '.xlsx'), sheet=2, fillMergedCells = TRUE, colNames = TRUE)  ##base facility
    this_mdc_proportion1 <- data.frame(NULL)

    .mpp_buf <- list()
    for(j in 2*(1:((nrow(this_mdc_proportion0)%/%2-1) ) )+1 ){
        tmp1 <- this_mdc_proportion0[c(j,j+1),]
        colnames(tmp1) <- paste0('X', 1:ncol(tmp1))
        tmp2 <- tmp1[1, c(1:4)]
        tmp3 <- tmp1[, c(5:ncol(tmp1))]
        tmp3[] <- sapply(tmp3, as.numeric)

        nmp1 <- this_mdc_patient0[c(j,j+1),]
        colnames(nmp1) <- paste0('X', 1:ncol(nmp1))
        nmp2 <- nmp1[1, c(1:4)]
        nmp3 <- nmp1[, c(5:ncol(nmp1))]
        nmp3[] <- sapply(nmp3, as.numeric)
        nmp_all <- as.data.frame(t(apply(nmp3, 2, function(x) { sum(as.numeric(x), na.rm=T)})))
        tmp_all <- nmp_all  / apply(nmp_all, 1, function(x) {sum(as.numeric(x), na.rm=T)})
                all_col <- paste0('alp', sprintf('%02s', 1:length(tmp_all))); yes_col <- paste0('yep', sprintf('%02s', 1:length(tmp_all))) ; non_col <- paste0('nop', sprintf('%02s', 1:length(tmp_all)))
        colnames(tmp_all) <- all_col
        tmp_yes <- tmp3[2,]; colnames(tmp_yes) <- yes_col
        tmp_non <- tmp3[1,]; colnames(tmp_non) <- non_col
        .mpp_buf[[length(.mpp_buf) + 1L]] <- cbind(tmp2, tmp_all, tmp_yes, tmp_non)
    }
    this_mdc_proportion1 <- dplyr::bind_rows(.mpp_buf)
    numh <- match(this_dgg1$fid, this_mdc_proportion1$fid)
    bb1 <- c(all_col, yes_col, non_col)
    names(bb1) <- bb1
    for(j in 1:length(bb1)){
        this_dgg1[, bb1[j]] <- format_1_vec(round(as.numeric(this_mdc_proportion1[, names(bb1)[j]][numh])*100, 1))
    }
    this_dgg2 <- this_dgg1

    ######zain_mdc
    xlsx_file0 <- paste0(dir, 'zain_mdc/', this_time1, '.xlsx')
    this_sheet0 <- getSheetNames(xlsx_file0)
    this_zain0 <- NULL
    if(length(this_sheet0) < 4){
        this_zain0 <- read.xlsx(xlsxFile = xlsx_file0, sheet=2, fillMergedCells = TRUE, colNames = TRUE)
        this_zain0 <- this_zain0[which(!is.na(this_zain0[,1])),1:ncol(this_zain0) ]
    }else{
        for(j in c(2,4:length(this_sheet0))){
            this_zain1 <- read.xlsx(xlsxFile = xlsx_file0, sheet=j, fillMergedCells = TRUE, colNames = TRUE)
            this_zain1 <- this_zain1[which(!is.na(this_zain1[,1])), ]
            if(j == 2){
                this_zain0 <- this_zain1
            }else{
                this_zain0 <- cbind(this_zain0, this_zain1[, 4:ncol(this_zain1)])
            }
        }
    }
    this_zain2 <- this_zain0[2:nrow(this_zain0),]
    cc1 <- c('全MDC', paste0('MDC', sprintf('%02s', 1:18)))
    names(cc1) <- c(sprintf('%02s', 0:18))
    dd1 <- c('num','me0','me1', 'in0', 'me2', 'in1' )
    for(j in 1:length(cc1)){
        nump <- which(grepl(cc1[j], colnames(this_zain2)))
        colnames(this_zain2)[nump] <- paste0(dd1, names(cc1)[j])
        for(k in nump){
            if(k != nump[1]){
                this_zain2[,k] <- format_y_vec(round(as.numeric(this_zain2[,k]),2), 2)
            }
        }
    }
    numq <- match(this_dgg2$fid, this_zain2$fid)
    bb1 <- unlist(lapply(names(cc1), function(x) {return(paste0(dd1, x))}))
    for(j in 1:length(bb1)){
        this_dgg2[, bb1[j]] <- this_zain2[, bb1[j]][numq]
    }
    this_dgg2[, 'num4918'] <- this_zain2[,10][numq]
    this_dgg2[, 'pro4918'] <- format_1_vec(round(as.numeric(this_zain2[,11][numq])*100, 1))

    ###############Other index
    t_info_list <- info_list[[as.character(this_time1)]]
    jcol_lis2 <- NULL
    for(j in 1:length(t_info_list)){
        tt_info_list <- t_info_list[[j]]
        tt_ee1 <- ee1[[j]]
        numq <- match(this_dgg2$fid, tt_info_list$fid)
        if(tt_ee1$mdc == "ambulance"){
            this_dgg2[, "apn"] <- tt_info_list[, "apn"][numq]
        }
        for(k in 1:length(tt_ee1$col)){
            tt_col <- tt_ee1$col[k]
            this_dgg2[, tt_col] <- tt_info_list[, tt_col][numq]
        }
        jcol_lis2[[paste0(tt_ee1$mdc, "_")]] <- c(tt_ee1$col, "apn")
    }

    #############################
    this_dgg2[is.na(this_dgg2)] <- ''
    jcol_list <- list(bed_ =c('bll', 'dpb', 'dpp', 'bre', 'bti', 'bps', 'bry',  'bke', 'tst', 'bnk', "apn" ))
    for(j in 1:18){
        jcol_list[[paste0('patient_m', sprintf('%02s', j) )]] <- paste0(c('all', 'yes', 'non','alp', 'yep', 'nop'),  sprintf('%02s', j) )
    }
    for(j in 0:18){
        jcol_list[[paste0('zaiin_m', sprintf('%02s', j) )]] <- paste0(c('num', 'me0', 'me1', 'me2', 'in0', 'in1'),sprintf('%02s', j) )
    }
    jcol_list <- append(jcol_list, jcol_lis2)
    for(j in 1:length(jcol_list)){
        this_col1 <- jcol_list[j]
        this_dg0 <- this_dgg2[, c('X3', 'kokuji', 'fid', 'short_name', 'td_sq', 'ntn', this_col1[[1]])]
        noop1 <- apply(this_dg0[, this_col1[[1]], drop=F], 1, function(x) { return(!(all(x==0) | all(x== '')) )} )
        this_dg0 <- this_dg0[which(noop1) ,]
        ###ordering
        if(names(this_col1) %in% c("outcome_", "route_", "discharge_")){
            this_dg0 <- this_dg0
        }else if(grepl('num', this_col1[[1]][1])){
            this_dg0 <- this_dg0[order(as.numeric(this_dg0[, this_col1[[1]][2]])), ]
        }else{
            this_dg0 <- this_dg0[order(as.numeric(this_dg0[, this_col1[[1]][1]]), decreasing=T), ]
        }
        ###[OPT] for(k in 1:nrow) + append を lapply に
        .col_names <- this_col1[[1]]
        .col_short <- substring(.col_names, 1, 3)
        lss1 <- lapply(seq_len(nrow(this_dg0)), function(k){
            this_dg1 <- this_dg0[k,]
            lss2 <- list(hs2=c(this_dg1$X3,this_dg1$fid), shn=this_dg1$short_name, tds=this_dg1$td_sq, ntn=this_dg1$ntn)
            for(l in seq_along(.col_names)){
                lss2[[.col_short[l]]] <- this_dg1[1, .col_names[l]]
            }
            lss2
        })
        lss0 <- NULL
        lss0[['row1']] <- lss1
        lss0[['time1']] <- this_time1
        lss0[['shn1']] <- unique(this_dgg1$short_name)
        lss0[['ntc1']] <- unique(this_dgg1$ntc)
        lss0[['time_list1']] <- time1
        lss1_json <- toJSON(lss0, auto_unbox = TRUE, pretty= FALSE  )
        lss1_file <- paste0(dir_rank, this_time1, '_', names(this_col1),  '.json')
        write(lss1_json, lss1_file)
        if(this_time1 == time1[length(time1)]){
            lss1_file <- paste0(dir_rank, names(this_col1),  '.json')
            write(lss1_json, lss1_file)
        }
    }
}  ############ for i
#####################

#####################path for bed 2024/1/26
bed_ee1 <- list(params = list(bed = "bed", mdc ="bed", mdn = "病床数", columns = bed_columns ))
oth_ee1 <- lapply(ee1, function(x){return( list(params = list(bed = x$mdc, mdc = x$mdc, mdn = x$mdn, columns = x$columns )))})
bed_list2 <- list(bed_ee1)
for(i in 1:length(oth_ee1)){
    bed_list2 <- append(bed_list2, list(oth_ee1[[i]]))
}
bed_list2_json <- toJSON(bed_list2, auto_unbox = TRUE, pretty= TRUE  )
bed_list2_file <- paste0(dir_link,  'bed_path.json')
write(bed_list2_json, bed_list2_file)

#####################path for mdc
path1_list2 <-NULL
for(i in 1:length(nic)){
    path1_list0 <- list(mdc=paste0('m', sprintf('%02s', i)), mdn=nic[i] )
    path1_list1 <- list(params= path1_list0)
    path1_list2 <- append(path1_list2, list(path1_list1))
    path1_list2_json <- toJSON(path1_list2, auto_unbox = TRUE, pretty= FALSE  )
    path1_list2_file <- paste0(dir_link,  'path1.json')
    write(path1_list2_json, path1_list2_file)
}
###############

###########hospital list
###[OPT] 6000 件超の病院別 JSON 出力ループを mclapply で並列化
###      worker は時刻ごとの time_hosp_list1 / facility_list / info_list / kokuji_ref を fork 共有
bb1_outer <- c('sts',  'dpi', 'dpb', 'dpk', 'dpp', 'bre', 'bti', 'bps', 'bry',  'bke', 'bll', 'tst' )
names(bb1_outer) <- c('X3',     'X6',   'X7',  'X8',  'X9', 'X10', 'X11',  'X12', 'X13', 'X14', 'X15', 'X16'  )

###[OPT] time_hosp_list1 を病院名検索のために事前にハッシュ化
.time_hosp_name_to_idx <- lapply(time_hosp_list1, function(x){
    setNames(seq_along(x), names(x))
})

.hosp_worker <- function(g){
    this_hosp2 <- hosp2[g]
    bb1 <- bb1_outer
    gg_list1s <-gg_list <-  NULL
    ssg_list <- int_list <- NULL
    basic_list <- category_list <- category_lis0 <- basic_lis0 <-  NULL
    did_list1 <- dis_list1 <- NULL
    time_list2 <- time_basic <- time_category <-  c()
    for(h in 1:length(time2)){
            this_time2 <- time2[h]
            this_index <- .time_hosp_name_to_idx[[h]][[this_hosp2]]
            this_ff1 <- if(!is.null(this_index)) time_hosp_list1[[h]][[this_index]] else data.frame(NULL)
            time_list2 <- c(time_list2, this_time2)
            ###################
            if(!is.null(this_ff1) && nrow(this_ff1) > 0){
                time_category <- c(time_category, this_time2)
                z_col1 <- which(grepl('在院日数', colnames(this_ff1) ))
                ###[OPT] match() でベクトル化
                .nic_idx <- match(this_ff1$nid, mdc1$nid)
                this_ff1$nic <- mdc1$nic[.nic_idx]
                ###[OPT] format_1 を vectorize
                for(i in z_col1){
                    this_ff1[, i] <- format_1_vec(round(as.numeric(this_ff1[, i]), 1))
                }
                this_nid_name <- unique(this_ff1$nid_name)
                this_ff1[is.na(this_ff1)] <- ''
                ######did_list1, dis_list1
                top_id0 <- rev(order(this_ff1$件数_all))
                if(length(top_id0) < 3){top_id1 <- top_id0[1:length(top_id0)]}else{top_id1 <- top_id0[1:3]}
                if(length(top_id1) > 1){
                    did_list1 <- this_ff1$did[top_id1]
                    dis_list1 <- this_ff1$dis[top_id1]
                }else{
                    did_list1 <- list(this_ff1$did)
                    dis_list1 <- list(this_ff1$dis)
                }
                gg_list2s <- NULL
                ##########################
                for(i in 1:length(this_nid_name)){
                    this_ff2 <- subset(this_ff1, this_ff1$nid_name == this_nid_name[i])
                    for(j in 1:nrow(this_ff2)){
                        this_ff3 <- this_ff2[j, ]
                        gg_list3 <- list(nid=this_ff3$nid, nid_name=this_ff3$nid_name, nic=this_ff3$nic, dis=this_ff3$dis, did=this_ff3$did, di2=c(this_ff3$dis,this_ff3$did), ran=this_ff3$rank_id, rap=this_ff3$rank_id_pre, kll=this_ff3$件数_all, kes=this_ff3$件数_yes, kon=this_ff3$件数_no,
                                zll=this_ff3$在院日数_all, zes=this_ff3$在院日数_yes, zon=this_ff3$在院日数_no, ark=this_ff3$rank_id, prk=this_ff3$rank_id_pre )
                        gg_list2s <- append(gg_list2s, list(gg_list3))
                    }
                }######for i
                this_nics <- unique(this_ff1$nic)
                if(length(this_nics) == 1) { this_nics <- list(this_nics)}
                category_lis0 <- list(time = this_time2, nics = this_nics,  categories = gg_list2s)
                category_list[[as.character(this_time2)]] <- category_lis0
            }###if nrow(ff1 > 0)

            tfac2 <- facility_list[[paste0(this_time2)]]
            numt  <- which(tfac2$fid == this_hosp2)
            if(length(numt) > 0){
                time_basic <- c(time_basic, this_time2)
                for(i in 1:length(bb1)){
                    basic_lis0[["bed"]][[bb1[i]]] <- tfac2[, names(bb1)[i]][numt]
                }
                t_info_list <- info_list[[as.character(this_time2)]]
                for(i in 1:length(t_info_list)){
                    t_ee1 <- ee1[[i]]
                    tt_info_list <- t_info_list[[i]]
                    if(t_ee1$mdc == "ambulance" ){
                        basic_lis0[[t_ee1$mdc]][["apn"]] <- tt_info_list[, "apn"][numt]
                    }
                    for(j in 1:length(t_ee1$col)){
                        basic_lis0[[t_ee1$mdc]][[t_ee1$col[j]]] <- tt_info_list[, t_ee1$col[j]][numt]
                    }
                }
                basic_lis0$time <- this_time2
                basic_list[[as.character(this_time2)]] <- basic_lis0
            }
    }##########for h
    this_kokuji <- kokuji_ref[which(kokuji_ref$fid == this_hosp2), ]
    hospdef_ls <- NULL
    for(h in 1:ncol(this_kokuji)){
        hospdef_ls[[colnames(this_kokuji)[h]]] <- this_kokuji[1, colnames(this_kokuji)[h]]
    }
    hospdef_ls$kokuji <- this_hosp2; hospdef_ls$hospital <- hospdef_ls$X3
    if(length(time_category) == 1){time_category <- list(time_category)}; if(length(time_basic) == 1){time_basic <- list(time_basic)}; if(length(time_list2) == 1){time_list2 <- list(time_list2)}
    hospdef_ls$time_category <- time_category; hospdef_ls$time_basic <- time_basic; hospdef_ls$time_list2 <- time_list2
    hospdef_ls$did_list1 <- did_list1; hospdef_ls$dis_list1 <- dis_list1
    ####hospital2
    hosp_int_ls <- list(def = hospdef_ls, basic = basic_list, category = category_list)
    hosp_int_ls_json <- toJSON((hosp_int_ls), auto_unbox = TRUE, pretty= FALSE  )
    hosp_int_ls_file <- paste0(dir_hospital3, this_hosp2, '_int.json')
    write(hosp_int_ls_json, hosp_int_ls_file)

    #################
    hosp_ssg_ls <- list(def = hospdef_ls, basic = NULL, category = NULL)
    time_basic <- unlist(time_basic); time_category <- unlist(time_category)
    if(length(basic_lis0) > 0){hosp_ssg_ls$basic[[time_basic[length(time_basic)]]] <- basic_lis0}
    if(length(category_lis0) > 0){hosp_ssg_ls$category[[time_category[length(time_category)]]] <- category_lis0}
    hosp_ssg_ls_json <- toJSON((hosp_ssg_ls), auto_unbox = TRUE, pretty= FALSE  )
    hosp_ssg_ls_file <- paste0(dir_hospital3, this_hosp2, '_ssg.json')
    write(hosp_ssg_ls_json, hosp_ssg_ls_file)
    if(g %% 1000 == 0){print(paste0(g, ' ', this_hosp2))}
    NULL
}

###[OPT] mclapply で並列実行 (mc.cores=2L)
invisible(mclapply(seq_along(hosp2), .hosp_worker,
                   mc.cores = getOption("mc.cores", 2L),
                   mc.preschedule = TRUE))

#save.image(paste0(dir, 'save4.rdata'))
#load(paste0(dir, 'save4.rdata'))

#########################################
############## path for ssg getstatic path hosp
this_time1 <- time1[length(time1)]
time2 <- names(time_hosp_list1)

###[OPT] td_df1 列を short_name 経由で一括反映 (元の二重 for を vectorize)
.row_idx <- .td_short_to_idx[dg_ref2$short_name]
for(i in 1:ncol(td_df1)){
    if(colnames(td_df1)[i] == 'short_name') next
    this_td <- colnames(td_df1)[i]
    dg_ref2[, this_td] <- td_df1[.row_idx, i]
}

lss1 <- NULL
dg_ref3 <- dg_ref2[order(dg_ref2$td_sq),]
###[OPT] match() でベクトル化
numh <- match(dg_ref3$fid, facility_list[[as.character(time1[length(time1)]) ]]$fid)
bb1 <- c('sts',  'dpi', 'dpb', 'dpk', 'dpp', 'bre', 'bti', 'bps', 'bry',  'bke', 'bll', 'tst' )
names(bb1) <- c('X3',     'X6',   'X7',  'X8',  'X9', 'X10', 'X11',  'X12', 'X13', 'X14', 'X15', 'X16'  )

for(i in 1:length(bb1)){
    dg_ref3[, bb1[i]] <- facility_list[[as.character(time1[length(time1)]) ]][, names(bb1)[i]][numh]
}

t_info_list <- info_list[[as.character(time1[length(time1)])]]
for(i in 1:length(t_info_list)){
    t_ee1 <- ee1[[i]]
    tt_info_list <- t_info_list[[i]]
    if(t_ee1$mdc == "ambulance"){
        dg_ref3[, "apn"] <- tt_info_list[, "apn"][numh]
    }
    for(j in 1:length(t_ee1$col)){
        dg_ref3[, t_ee1$col[j]] <- tt_info_list[, t_ee1$col[j]][numh]
    }
}

dg_ref3 <- replace(dg_ref3, is.na(dg_ref3), "")
dg_ref4_apn <- as.numeric(dg_ref3$apn)
dg_ref4_apn[which(is.na(dg_ref4_apn))] <- 0
dg_ref4 <- dg_ref3[rev(order(dg_ref4_apn)), ]
###[OPT] for(i in 1:nrow) + append を lapply に
lss1 <- lapply(seq_len(nrow(dg_ref4)), function(i){
    this_dg1 <- dg_ref4[i,]
    lss2 <- list(hospital=this_dg1$fid, hsn = this_dg1$X3, hs2=c(this_dg1$X3,this_dg1$fid), short_name=this_dg1$short_name, td_sq=this_dg1$td_sq, bll = this_dg1$bll, dpb = this_dg1$dpb, apn = this_dg1$apn, amn = this_dg1$amn, e1n = this_dg1$e1n, e2n = this_dg1$e2n, rfn = this_dg1$rfn)
    list(params = lss2)
})

lss1_json <- toJSON(lss1, auto_unbox = TRUE, pretty= FALSE  )
lss1_file <- paste0(dir_link, 'hospital_ssg_list.json')
write(lss1_json, lss1_file)
###############################################

########additional disease path
