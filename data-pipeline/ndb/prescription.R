library(openxlsx)
library(jsonlite)
library(randomcoloR)

options(mc.cores=2L)
options(scipen=999)

ndb_dir <- Sys.getenv("STAT_NDB_DIR", "~/Dropbox/stat/ndb/")
dat_dir <- paste0(ndb_dir, "dat/")
exp_dir <- paste0(ndb_dir, "exp/")
sho_dat_dir <- paste0(dat_dir, "shohou/")
sho_dat_dir2 <- paste0(dat_dir, "shohou2/")
sho_exp_dir <- paste0(exp_dir, "shohou/")
ref_dat_dir <- paste0(dat_dir, "reference/")
pre_exp_dir <- paste0(exp_dir, "prescription/")
pathndb_exp_dir <- paste0(exp_dir, "path_ndb/")

setwd(ndb_dir)
options(stringsAsFactors=FALSE)

base_dir <- Sys.getenv("STAT_BASE_DIR", "~/Dropbox/stat/")
source(paste0(base_dir, "prefecture_function.R"))

formatt <- function(x){format(x, big.mark=",", scientific=F)}
format2 <- function(x, y){
  if(y >= 1000){
    return(round(x))
  }else{
    return(signif(x, digits = 3))
  }
}

plusminus <- function(x){
  x1 <- as.numeric(x)
  if(is.na(x1)){
    return('ne1')
  }else if(x1 > 0){
    return('pl1')
  }else if (x1 < 0){
    return('mi1')
  }else{
    return('ne1')
  }
}
plusminus_pre <- function(x){
  x1 <- as.numeric(x)
  if(is.na(x1)){
    return('')
  }else if(x1 > 0){
    return('+')
  }else{
    return('')
  }
}
write2 <- function(x,y){
  lapply(y, function(y1) {
    write(x, y1)
    })
}
dir.create2 <- function(x){
  lapply(x, dir.create)
}
vector_to_list <- function(x){
  if(length(x) == 0){
    return("")
  }else if(length(x) == 1){
    return(list(x))
  }else{
    return(x)
  }
}
###########Definition
   set.seed(2)
    n <- 300
    palette <- distinctColorPalette(n)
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
    ###td_df1 line color
    td_df1$lcr <- palette[3:(nrow(td_df1) + 2)]

set.seed(2)
tml <- 2023:2015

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
gsub0 <- c("+", "", "", "", "-", "")
names(gsub0) <- c("以上", "男性", "女性", "_", "～", "歳")
gsub_all <- function(x,gsub1){
  y1 <- x
  for(i in 1:length(gsub1)){
    th_gsub1 <- gsub1[i]
    y1 <- gsub(names(th_gsub1), as.character(th_gsub1), y1)
  }
  return(y1)
}

###shohou

sho1 <- 1:18
sho1_base <- c("out_sex", "out_pre", "inn_sex", "inn_pre", "adm_sex", "adm_pre")
names(sho1) <- unlist(lapply(c("nai_", "gai_", "tyu_" ), function(x) { return(paste0(x, sho1_base))}))
col_sh1 <- c("eid", "enm", "did", "dnm", "unt", "dcl", "dpr", "gnr", "sum")
names(col_sh1) <- c("薬効\r\n分類", "薬効分類名称", "医薬品\r\nコード", "医薬品名", "単位", "薬価基準収載\r\n医薬品コード", "薬価", "後発品\r\n区分", "総計")
sex1 <- c("mal", "fem")
names(sex1) <- c("男性", "女性")

#########splitting xlsx file 3 > 1
#####1~6 files: 内服　7:8 files 外用　9:10 注射
sho1_2 <- c("inn_sex", "out_sex", "adm_sex", "inn_pre", "out_pre", "adm_pre")
sho1_3 <- unlist(lapply(c("gai_", "tyu_" ), function(x) { return(paste0(x, sho1_2))}))
Split_files <- FALSE
#Split_files <- TRUE
if(Split_files){
########################
  for(g in 1:length(tml)){
    #g <- 1
    th_tml1 <- tml[g]
    th_dir1 <- paste0(sho_dat_dir, th_tml1, "/")
    th_dir2 <- paste0(sho_dat_dir2, th_tml1, "/")
    th_files1 <- list.files(th_dir1)
    ########for h
    for(h in 1:6){
      th_fl2 <- paste0(th_dir1, th_files1[h])
      th_fl3 <- paste0(th_dir2, names(sho1)[h], ".xlsx")
      th_xl1 <- read.xlsx(xlsxFile = th_fl2, fillMergedCells = TRUE, colNames = TRUE) 
      write.xlsx(th_xl1, file = th_fl3, colNames = TRUE)
    }
    #############
    xls0 <- NULL
    for(h in 7:10){
      th_fl2 <- paste0(th_dir1, th_files1[h])
      th_xl1 <- read.xlsx(xlsxFile = th_fl2, fillMergedCells = TRUE, colNames = TRUE) 
      sheet_length1 <- length(getSheetNames(th_fl2))
        if(sheet_length1 == 1) next
      ##############
      for(i in 1:sheet_length1){
        th_xl2 <- read.xlsx(xlsxFile = th_fl2, fillMergedCells = TRUE, colNames = TRUE, sheet = i) 
        xls0 <- append(xls0, list(th_xl2))
        #th_nm1 <- paste0(gsub('.xlsx', '', th_fl2, fixed = T), i, ".xlsx")
        #write.xlsx(th_xl2, file = th_nm1, colNames = TRUE)
        #th_xl2 <- read.xlsx(xlsxFile = th_nm1, fillMergedCells = TRUE, colNames = TRUE) 
      }
      ##############
    }
    #############
    for(h in 1:length(xls0)){
      th_xl3 <- xls0[[h]]
      th_fl4 <- paste0(th_dir2, sho1_3[h], ".xlsx")
      write.xlsx(th_xl3, file = th_fl4, colNames = TRUE)
    }
  }
  ##########################
}

##########################
##########################
get_new_drg_file <- FALSE
#get_new_drg_file <- TRUE
######################
if(get_new_drg_file){
####################
  gls1 <- NULL
  hls1_format <- NULL
  for(g in 1:length(tml)){
    #g <- 1
    #g <- 5
    th_tml <- tml[g]
      print(th_tml)
    th_tml1 <- th_tml
    #th_dir1 <- paste0(sho_dat_dir, th_tml1, "/")
    th_dir1 <- paste0(sho_dat_dir2, th_tml1, "/")
    th_files0 <- sort(list.files(th_dir1))
    th_files1 <- th_files0[which(!grepl("~$", th_files0, fixed = T))]
    hls1 <- NULL
  ##############
  #########for h
    for(h in 1:length(sho1)){
      #h <- 1
      #h <- 2
      th_sho1 <- sho1[h]
      #sh1 <- read.xlsx(xlsxFile = paste0(th_dir1, th_files1[th_sho1]), fillMergedCells = TRUE, colNames = TRUE) 
      sh1 <- read.xlsx(xlsxFile = paste0(th_dir1, names(th_sho1), ".xlsx"), fillMergedCells = TRUE, colNames = TRUE) 
      sh2 <- data.frame(NULL)
      for(i in 1:length(col_sh1)){
        th_col_sh1 <- col_sh1[i]
        ##総計を変換する
        present_soukei <- grepl("総計\r\n(処方数量)", sh1[2,], fixed = T) 
        if(any(present_soukei)){
          sh1[2, which(present_soukei)] <- "総計"
        }
        col_present1 <-   names(th_col_sh1) == sh1[2,]
          if(any(col_present1)){
            sh3 <- as.data.frame(sh1[3:nrow(sh1), which(col_present1)[1]])
            colnames(sh3) <- th_col_sh1
            if(dim(sh2)[1] == 0  ){
              sh2 <- sh3
            }else{
              sh2 <- cbind(sh2, sh3)
            }
          }else{
            sh2$unt <- ""
          }
      }
      ##########
      ###if sex
      if(any(grepl("歳", sh1[2,]))){
        col_sex1 <- c(which(sh1[1,] == "男"), which(sh1[1,] == "女"))
        col_sex2 <- list(col_sex1[1]:(col_sex1[2]-1), col_sex1[2]:ncol(sh1) )
        ss2 <- data.frame(NULL)
        for(i in 1:2){
          th_col_sex2 <- col_sex2[[i]]
          th_sex1 <- sex1[i]
          for(j in 1:length(th_col_sex2)){
            th_col_sex3 <- th_col_sex2[j]
            th_col_sex4 <- sh1[2, th_col_sex3]
            ss3_col <- paste0(names(th_sex1), "_", th_col_sex4)
            ss31 <- sh1[3:nrow(sh1), th_col_sex3]
            ss31[which(ss31 == "-")] <- NA
            ss3 <- as.data.frame(ss31)
            colnames(ss3) <- ss3_col
            if(dim(ss2)[1] == 0){
              ss2 <- ss3
            }else{
              ss2 <- cbind(ss2, ss3)
            }
          }
        }
      }else{
        td_col1 <- td_df1$td_name[2:nrow(td_df1)]
        ss2 <- data.frame(NULL)
        for(i in 1:length(td_col1)){
          ss3_col <- td_col1[i]
          ss3 <- as.data.frame(sh1[3:nrow(sh1), which(sh1[2,] == ss3_col)])
          colnames(ss3) <- ss3_col
          if(dim(ss2)[1] == 0){
            ss2 <- ss3
          }else{
            ss2 <- cbind(ss2, ss3)
          }
        }
      }
    ################# 
      sm3 <- cbind(sh2, ss2)
      ####eid, enm filling
      eid1 <- enm1 <- NA
      for(i in 1:nrow(sm3)){
        th_sm3 <- sm3[i,]
        if(!is.na(th_sm3$eid) ){
          eid1 <- th_sm3$eid
        }else{
          sm3$eid[i] <- eid1
        }
        if(!is.na(th_sm3$enm) ){
          enm1 <- th_sm3$enm
        }else{
          sm3$enm[i] <- enm1
        }
      }
      ##########
      hls1 <- append(hls1, list(sm3))
    }#######for h
  ############
    names(hls1) <- names(sho1)
    ###########mutate hls1 to latest year format
    if(g == 1){
      hls1_format <- hls1
      hls2 <- hls1
    }else{
      ###
      hls2 <- NULL
      for(h in 1:length(sho1)){
        #h <- 1
        thi_sho1 <- sho1[h]
        hls1_tmp <- hls1_format[[thi_sho1]]
        hls1_for <- hls1[[thi_sho1]]
        hls1_for_base1 <- hls1_for[1, ]
        thi_col1 <- colnames(hls1_tmp)
        hls1_sum <- data.frame(NULL)
        #col_na1 <- c("sum", colnames(hls1_for_base1)[which(!colnames(hls1_for_base1) %in% col_sh1)] )
        col_na1 <- c("dpr", "sum", colnames(hls1_for_base1)[which(!colnames(hls1_for_base1) %in% col_sh1)] ) ##price to NA
        for(i in 1:nrow(hls1_tmp)){
          #i <- 1
          thi_hls1_tmp <- hls1_tmp[i, ]
          thi_did1 <- hls1_tmp$did[i]
          thi_did2 <- which(thi_did1 == hls1_for$did)
          hls1_for_base2 <- hls1_for_base1
          if(length(thi_did2) !=0){
            #hls1_sum <- rbind(hls1_sum, hls1_for[thi_did2, ])
            hls1_for_base2[, col_sh1] <- thi_hls1_tmp[, col_sh1]
            hls1_for_base2[, col_na1] <- hls1_for[thi_did2, col_na1]
            hls1_sum <- rbind(hls1_sum, hls1_for_base2)
          }else{
            hls1_for_base2[, col_sh1] <- thi_hls1_tmp[, col_sh1]
            hls1_for_base2[, col_na1] <- NA
            hls1_sum <- rbind(hls1_sum, hls1_for_base2)
          }
        }#### for i
        ##########
        hls2 <- append(hls2, list(hls1_sum))
      }######## for h
      ##############
      names(hls2) <- names(sho1)
    }############
    ##########
    gls1 <- append(gls1, list(hls2))
  } #######for g
  ##############
  names(gls1) <- tml

  # ##############price NA to same number among the year
  # for(g in 1:length(tmlr)){
  #   #g <- 6
  #   th_tmlr <- tmlr[g]
  #   year_df1 <- data.frame(NULL)
  #   th_gls1 <- gls1[[as.character(th_tmlr)]]
  #   ####for h
  #   for(h in 1:length(th_gls1)){
  #     #h <- 1
  #     th_gls2 <- th_gls1[[h]][, c("did", "dpr", "sum")]
  #     year_df1 <- rbind(year_df1, th_gls2)
  #   }
  #   ####
  #   did_all <- unique(year_df1$did)
  #   ####for h
  #   for(h in 1:length(did_all)){
  #     #h <- 5045 #did = 622821001
  #     #h <- 176  #did = 622670401
  #     th_did <- did_all[h]
  #     th_year1 <- subset(year_df1, year_df1$did == th_did)
  #     ######dpr check
  #     dpr1 <- th_year1$dpr
  #       if(!(all(is.na(dpr1)) | !all(is.na(dpr1)))) break
  #     ######
  #   }
  #   ####
  # }

  ##############
  gls1_file <- paste0(dat_dir, "gls1.r")
  save(gls1, file = gls1_file)
}else{
  gls1_file <- paste0(dat_dir, "gls1.r")
  #save(gls1, file = gls1_file)
  load(gls1_file)
}
##############################

########################################
##############From KEGG Drug Integration 2024.01.13
library(tidyverse)
library(rvest)
library(stringi)
library(httr)
dir_drug <- paste0(ndb_dir, "kegg_drug/")

DOWNLOAD_KEGG <- FALSE
#DOWNLOAD_KEGG <- TRUE
ua <- user_agent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
if(DOWNLOAD_KEGG){
# 止まったページ (21ページ目) から再開するように変更
  for(i in 1:319){
    
    print(paste0("--- Processing Page ", i, " ---"))
    
    medicus_url <- paste0("https://www.kegg.jp/medicus-bin/search_drug?&display=kegg_drug&page=", i )
    
    # ページ一覧の取得（リトライ機能付き）
    page_success <- FALSE
    retry_count_page <- 0
    
    while(!page_success){
      # httr::GET でアクセス（User-Agent付き）
      res <- try(GET(medicus_url, ua), silent = TRUE)
      
      if(inherits(res, "try-error") || status_code(res) != 200){
        # エラーまたは200 OK以外（403など）の場合
        cat(paste0("Page ", i, " access failed (Status: ", ifelse(inherits(res, "try-error"), "Error", status_code(res)), "). Waiting 300 sec...\n"))
        Sys.sleep(300) # 403が出たら5分待機
        retry_count_page <- retry_count_page + 1
        if(retry_count_page > 5) stop("Access blocked completely. Stopping script.")
      } else {
        page_success <- TRUE
      }
    }
    
    # HTML解析
    html1 <- read_html(res)
    tbl <- html_elements(html1, css = "body > .box2 > .list1 > tr > td:nth-child(1) > a") %>% html_text()
    
    # 各薬品のダウンロード
    for(j in 1:length(tbl)){
      t_idx <- tbl[j]
      
      # 空白削除
      t_idx <- gsub("^\\s+|\\s+$", "", t_idx) 
      if(t_idx == "") next
      
      t_url <- paste0("https://www.kegg.jp/entry/", t_idx ,"+-ja")
      localFilePath <- paste0(dir_drug, t_idx, ".html")
      
      # 既にファイルがある場合はスキップ（再開時に効率的）
      if(file.exists(localFilePath) && file.info(localFilePath)$size > 0){
        # cat(paste0(t_idx, " skipped (exists)\n"))
        next
      }

      # 個別ページダウンロード（リトライ機能付き）
      max_retries <- 3
      retry_count <- 0
      download_success <- FALSE
      
      while(retry_count < max_retries && !download_success){
        
        # httr::GET でダウンロードして保存
        # download.file ではなく GET(write_disk()) を使う方がUser-Agentを効かせやすい
        res_file <- try(GET(t_url, ua, write_disk(localFilePath, overwrite=TRUE)), silent = TRUE)
        
        if (!inherits(res_file, "try-error") && status_code(res_file) == 200) {
          cat(paste0(t_idx, " success\n"))
          download_success <- TRUE
        } else {
          # 失敗時
          status <- ifelse(inherits(res_file, "try-error"), "Error", status_code(res_file))
          if(status == 403){
             cat(paste0(t_idx, " 403 Forbidden. Waiting 300 sec...\n"))
             Sys.sleep(300) # 403なら5分待つ
          } else {
             cat(paste0(t_idx, " fail (Status: ", status, "). Retrying in 10 sec...\n"))
             Sys.sleep(10)  # その他のエラーなら10秒
          }
          retry_count <- retry_count + 1
        }
      }
      # 【重要】アクセス間隔を広げる（最低3秒、推奨5秒）
      Sys.sleep(0.2) 
    }
    # ページ遷移の間隔もしっかり空ける
    Sys.sleep(5)
  }
}

######################
dir_kegg <- paste0(ndb_dir, "kegg_drug/")
htmls <- list.files(dir_kegg)
# th_gts1 <- gts1[[4]]
# th_gts1_names <- names(th_gts1)
# th_gts1_latest <- th_gts1[[th_gts1_names[length(th_gts1_names)]]]
# th_gts1_latest_gen <- subset(th_gts1_latest, th_gts1_latest$ei2 == "gen")
# th_gts1_latest_ind <- subset(th_gts1_latest, th_gts1_latest$ei2 == "ind")
# th_gts1_latest_gen$dng_split <- unlist(lapply(th_gts1_latest_gen$dng, function(x) {
#   return(unlist(strsplit(x, "（", fixed = T))[1])
#   }))
# gen_ls <- ind_ls <- NULL
# nomatch_dng <- match_dng <-c()
# htmls_ids <- c()
kounou_all <- sikkan_all <-  c()
kegg_df <- data.frame(NULL)
kegg_df_file <- paste0(dat_dir, "kegg_df.r")
#########################
#############kegg_df_make
kegg_df_make <- FALSE
#kegg_df_make <- TRUE
if(kegg_df_make){
  for(h in 1:length(htmls)){
  #for(h in 1:10){
    #h <- 1
    #h <- 1513
    #h <- 1165
    #h <- 2965
    if(h %% 1000 == 0){print(h)}
    t_htmls <- htmls[h]
    t_htmls_id <- unlist(strsplit(t_htmls, ".", fixed = T))[1]
    html2 <- read_html(paste0(dir_kegg, t_htmls), encoding = 'UTF-8')
    tb2 <- html_elements(html2, css = "body > div > table > tr > td > table.w1 > tr > td > table >tr")
    tb3 <- html_elements(tb2, css = "th > span") %>% html_text()
    kounou_list <- sikkan_list <- c()
    #####ippanmei
    if(!any(grepl("一般名", tb3))) next
    tb4 <- tb2[which(grepl("一般名", tb3))[1]]
    tb5 <- html_elements(tb4, css = "td > div") %>% html_text() 
    ippanme0 <- unlist(strsplit(tb5, "\\([a-zA-Z].*?\\);"))
    ippanme1 <- unlist(lapply(ippanme0, function(x){
        y <- unlist(strsplit(x, ";"))
        return(unlist(lapply(y, function(xx) {gsub(" ", "", xx)} )))
      }))
    ippanme2 <- ippanme1[which(ippanme1 != "")]
    ippanmei <- paste(ippanme2, collapse = ", ")
    #ippanmei <- unlist(strsplit(unlist(strsplit(tb5, " (", fixed = T))[1], ";"))[1]
    #####kounou
    if(any(grepl("効能", tb3))){
    tb4 <- tb2[which(grepl("効能", tb3))[1]]
    tb5 <- html_elements(tb4, css = "td > div") %>% html_text()
    kounou_list <- unlist(strsplit(tb5, ", "))
    kounou_all <- c(kounou_all, kounou_list)
    }
    #####sikkan
    if(any(grepl("疾患", tb3))){
    tb4 <- tb2[which(grepl("疾患", tb3))[1]]
    tb5 <- html_elements(tb4, css = "td > div") %>% html_text()
    tbsplit <- unlist(strsplit(tb5, "\\[DS:[^\\]]+\\] *\\(.*?\\) *\n|\\[DS:[^\\]]+\\] *\n?", perl = TRUE))
    sikkan_list <- unlist(lapply(tbsplit, function(x) { gsub(" ", "", x) }))
    sikkan_all <- c(sikkan_all, sikkan_list)  
    }
    kegg_d0 <- data.frame(kid =t_htmls_id, knm = ippanmei, kkn = paste(kounou_list, collapse=", "), ksk = paste(sikkan_list, collapse=", ") )
    kegg_df <- rbind(kegg_df, kegg_d0)
}
  save(kegg_df, file = kegg_df_file)
}else{
  load(kegg_df_file)
}
###################KEGG DRUG INTEGRATION
########################################
#######################
############
tmlr <- rev(tml)

#sho2 <- list(c(sho1[1], sho1[2]), c(sho1[3], sho1[4]), c(sho1[5], sho1[6]))
sho2 <- list(c(sho1[1], sho1[2], sho1[7], sho1[8],   sho1[13], sho1[14]), 
           c(sho1[3], sho1[4], sho1[9], sho1[10],  sho1[15], sho1[16]), 
           c(sho1[5], sho1[6], sho1[11], sho1[12], sho1[17], sho1[18]))
names(sho2) <- c("out", "inn", "adm")
sho2_name1 <- c("外来・院外", "外来・院内", "入院")
names(sho2_name1) <- names(sho2)

cls1 <- c("ind", "gen")
names(cls1) <- c("商品名", "一般名")

sho4_name0 <- c("out", "inn", "adm", "sum")
sho4_name1 <- c("外来・院外", "外来・院内", "入院", "合計")
names(sho4_name1) <- sho4_name0

generic_col1 <- c("gut", "gnn", "gdm")
names(generic_col1) <- names(sho2)

kbn_name0 <- c("nai", "gai", "tyu")
names(kbn_name0) <- c("内服", "外用", "注射")

sales_name <- c("slo", "sli", "sla") #slo 売上外来院外、sli　売上外来院内、sla 売上入院
names(sales_name) <- c("out", "inn", "adm")
sales_nam2 <- c("sgn", "sgy")
names(sales_nam2) <- c("売上_先発品", "売上_後発品")

shf_master_files <- list.files(ref_dat_dir)
shf_master31 <- data.frame(NULL)
for(i in 1:length(shf_master_files)){
  shf_master1 <- read.xlsx(xlsxFile = paste0(ref_dat_dir, shf_master_files[i]), fillMergedCells = TRUE, colNames = TRUE) 
  shf_master2 <- data.frame(dcm = substring(shf_master1[,"薬価基準収載医薬品コード"], 1, 7), dng = shf_master1[,"成分名"])
  shf_master311<- unique(shf_master2)
  unique_dng <- unique(shf_master311$dng)
  shf_master31 <- rbind(shf_master31, shf_master311)
}
shf_master3 <- unique(shf_master31)
# master_add <- c("2229100", "2233003", "2249104", "2325002", "2339206", "2479003", "4420001", "1143010" "1231010")
# names(master_add) <- c("ジヒドロコデインリン酸塩・dl-メチルエフェドリン塩酸塩・クロルフェニラミンマレイン酸塩", "L−メチルシステイン塩酸塩",
#  "桜皮エキス・リン酸コデイン", "ラニチジン", "ビオヂアスターゼ1000配合剤錠", "アリルエストレノール", "オーラノフィン", "アスピリン", "アクラトニウムナパジシル酸塩",
#    )
# shf_master32 <- data.frame(dcm = master_add, dng = names(master_add))
# shf_master3 <- rbind(shf_master31, shf_master32)

#############
######for g sho2
gts1_file <- paste0(dat_dir, "gts1.r")
make_gts1 <- FALSE
#make_gts1 <- TRUE
if(make_gts1){
  gts0 <- NULL
  gts1 <- NULL
  for(g in 1:length(sho2)){
    #g <- 1
    #g <- 2
    th_sho2 <- sho2[[g]]
    th_sho2_name1 <- names(sho2)[g]
    print(names(th_sho2))
    #########
    #799 他に分類されない治療を主目的としない医薬品 621203801 ボルヒール組織接着用 gai
    ####for h
    hts1 <- NULL
    for(h in 1:length(tmlr)){
      #h <- 8
      #h <- 1
      th_time1 <- tmlr[h]
        print(th_time1)
      shf2_1_1 <- gls1[[as.character(th_time1)]][[names(th_sho2[1])]]
      shf2_2_1 <- gls1[[as.character(th_time1)]][[names(th_sho2[2])]]
      shf2_1 <- cbind(shf2_1_1, shf2_2_1[, which(!colnames(shf2_2_1) %in% colnames(shf2_1_1))] )
      shf2_1$kbn <- "nai"

      shf2_1_2 <- gls1[[as.character(th_time1)]][[names(th_sho2[3])]]
      shf2_2_2 <- gls1[[as.character(th_time1)]][[names(th_sho2[4])]]
      shf2_2 <- cbind(shf2_1_2, shf2_2_2[, which(!colnames(shf2_2_2) %in% colnames(shf2_1_2))] )
      shf2_2$kbn <- "gai"

      shf2_1_3 <- gls1[[as.character(th_time1)]][[names(th_sho2[5])]]
      shf2_2_3 <- gls1[[as.character(th_time1)]][[names(th_sho2[6])]]
      shf2_3 <- cbind(shf2_1_3, shf2_2_3[, which(!colnames(shf2_2_3) %in% colnames(shf2_1_3))] )  
      shf2_3$kbn <- "tyu"

      shf2 <- rbind(shf2_1, shf2_2, shf2_3) 
       print(dim(shf2))

      ####dcl splitting >classified
      shf2$dcm <- substring(shf2$dcl, 1, 7)
      shf2$dcn <- substring(shf2$dcl, 1, 8)
      dcm_ls <- unique(shf2$dcm)
      shf2$ps1 <- as.numeric(shf2$dpr)*as.numeric(shf2$sum)
      shf2$dng <- NA
      #th_dcm1_na <- c()
      #th_dcm1_na_ls <- NULL
      no_dcm <- c()
        print(length(dcm_ls))
      #########
      #########一般名の名前寄せ
      for(i in 1:length(dcm_ls)){
        #i <- 29
        #i <- 1841
        th_dcm1 <- dcm_ls[i]
        if(length(shf_master3$dng[which(shf_master3$dcm == th_dcm1)]) != 0){
          shf2$dng[which(shf2$dcm == th_dcm1)] <- shf_master3$dng[which(shf_master3$dcm == th_dcm1)][1]
         }else{
          shf2$dng[which(shf2$dcm == th_dcm1)] <- ""
          no_dcm <- c(no_dcm, th_dcm1)
        #   ipp1 <- shf2$dnm[which(shf2$dcm == th_dcm1)]
        #   #print(paste(c(th_dcm1, ipp1), collapse= " ") )
        #   if(length(ipp1) == 1){
        #     shf2$dng[which(shf2$dcm == th_dcm1)] <- ipp1
        #   }else{
        #     ipp2 <- strsplit(ipp1[1:2], "")
        #     min_nchar <- min(nchar(ipp2))
        #     common_char <- c()
        #     for(j in 1:min_nchar){
        #       cc1 <- Reduce(intersect, list(ipp2[[1]][j], ipp2[[2]][j] ))
        #         if(length(cc1) == 0) break
        #       common_char <- c(common_char, cc1)
        #     }
        #     shf2$dng[which(shf2$dcm == th_dcm1)] <- unlist(strsplit(paste(common_char, collapse=""), "錠"))[1]
        #     #if(is.na(unlist(strsplit(paste(common_char, collapse=""), "錠"))[1])) break
        #     if(is.na(unlist(strsplit(paste(common_char, collapse=""), "錠"))[1])){
        #       #th_dcm1_na <- c(th_dcm1_na, th_dcm1)
        #       #th_dcm1_na_ls <- append(th_dcm1_na_ls, list(ipp1))
        #       shf2$dng[which(shf2$dcm == th_dcm1)] <- ipp1[1]
        #     }
        #   }
         }
      }
      ##########for i
      #shf3_master
      #dcm                      dng
      #1115400 チオペンタールナトリウム
      shf2$dc2 <- NA ###dc2は一般名ID = gen (general)
      unique_dng <- unique(shf2$dng) ###dc2, dngをuniqueにする。
      for(i in 1:length(unique_dng)){
        th_dng <- unique_dng[i]
        shf2$dc2[which(shf2$dng == th_dng)] <- shf_master3$dcm[which(shf_master3$dng == th_dng)][1]
      }
      shf2$dc3 <- shf2$dc2
      for(i in 1:length(kbn_name0)){
        th_kbn1 <- kbn_name0[i]
        shf2$dc2[which(shf2$kbn == th_kbn1)] <- unlist(lapply(shf2$dc3[which(shf2$kbn == th_kbn1)], function(x) {
            if(is.na(x)){
              return(NA)
            }else{
              return(paste0(x, "_", th_kbn1))
            }
          }))
      }
      dc2_ls <- na.omit(unique(shf2$dc2))
      ######fsm, msm計算 女性の合計、男性の合計
      shf2$sum <- as.numeric(shf2$sum)
      shf2$sum[which(is.na(shf2$sum))] <- 0
      shf2$fsm <- unlist(lapply(1:nrow(shf2), function(x){
          y1 <- shf2[x, ]
          return(sum(as.numeric(y1[, which(grepl("女", colnames(y1)))]), na.rm = T))
        }))
      shf2$msm <- unlist(lapply(1:nrow(shf2), function(x){
        y1 <- shf2[x, ]
        return(sum(as.numeric(y1[, which(grepl("男", colnames(y1)))]), na.rm = T))
      }))
      #shf2$msm <- as.numeric(shf2$sum) - as.numeric(shf2$fsm)
      shf2$fsm <- round(shf2$fsm)
      shf2$msm <- round(shf2$msm)
      ######in_col1はshf2 >shf2_sumで合計を計算するcolumnの定義。
      ex_col1 <- c(as.character(col_sh1), c("dcm", "dcn", "dng", "ps1", "dc2", "kbn"))
      ex_col2 <- ex_col1[which(ex_col1 != c("sum"))]
      in_col1 <- unique(c(colnames(shf2)[which(!colnames(shf2) %in% ex_col2)], "sls"))
      ############
      shf2$dsm <- "" 
      shf2$dsd <- ""
      shf2$e2d <- shf2$eid
      shf2$e3d <- paste(shf2$eid, "_", shf2$kbn, sep="")
      shf2$ps2 <- shf2$ps1 ####薬価*錠数の合計
      shf2$id2 <- shf2$did
      shf2$dn2 <- shf2$dnm
      shf2$i_1 <- shf2$did
      shf2$n_1 <- shf2$dnm
      shf2$i_2 <- ""
      shf2$n_2 <- ""
      shf2$dp2 <- unlist(lapply(round(as.numeric(shf2$dpr), 2), function(x){return(format(x, nsmall=2))} ) )
      #gen_colnum1 <- c("sum", 
      #colnames(shf2)[which(grepl("歳", colnames(shf2)) | (colnames(shf2) %in% td_df1$td_name ) )],
      #"ps1", "fsm", "msm", "ps2")  
      #gen_colnum2 <- paste0("g_", gen_colnum1)
      shf2$gun <- 0
      shf2$gum <- ""
      ######################################################################
      ###shf2 = 商品名のデータ。商品名ごとに売り上げを計算する。錠数sum * 薬価dp2 sls
      shf2$sls <- as.numeric(shf2$sum) * as.numeric(shf2$dp2)
      shf2$sgn <- shf2$sgy <- 0
      ########################################
      shf2_sum <- data.frame(NULL)  ###shf2_sumは一般名
      #unique_eid_of_dc2 <- 0
      for(i in 1:length(dc2_ls)){
        #i <- 1
        #i <- 3
        #i <- 39
        #i <- 1418
        th_dc21 <- dc2_ls[i]
        th_shf2_order <- which(shf2$dc2 == th_dc21)
        th_shf2 <- shf2[th_shf2_order, ]
        #   th_kbn <- unique(th_shf2$kbn)
        #   for(j in 1:length(th_kbn)){
        #     t2_shf2 <- subset(th_shf2, th_shf2$kbn == th_kbn[j])
        #     unique_eid_of_dc2 <- unique(t2_shf2$eid)
        #     if(length(unique_eid_of_dc2) > 1){ print(unique_eid_of_dc2); break} 
        # } 
        # if(length(unique_eid_of_dc2) > 1){ break} 
        # }
        #######################
        th_shf3 <- th_shf2[1,]
        for(j in 1:length(in_col1)){
          th_in_col1 <- in_col1[j]
          th_shf3[, th_in_col1] <- sum(as.numeric(th_shf2[, th_in_col1]), na.rm = T)
        }
        #######dsm2, dsd2 "ロラゼパム錠０．５ｍｇ「サワイ」, ワイパックス錠０．５　０．５ｍｇ, ロラゼパム錠１ｍｇ「サワイ」, ワイパックス錠１．０　１ｍｇ"
        dsm2 <- paste(th_shf2$dnm, collapse = ", ")
        dsd2 <- paste(th_shf2$did, collapse = ", ")
        eid2 <- paste(unique(th_shf2$eid) , collapse = ", ")
        eid3 <- paste(paste(unique(th_shf2$eid), "_", unique(th_shf2$kbn), sep="" ), collapse = ", ") #eidが重複しているところあり。
        th_shf3$dsm <- dsm2
        th_shf3$dsd <- dsd2
        th_shf3$e2d <- eid2
        th_shf3$e3d <- eid3
        shf2$dsm[th_shf2_order] <- dsm2
        shf2$dsd[th_shf2_order] <- dsd2
        #######
        th_shf3$ps2 <- sum(th_shf2$ps1, na.rm = T)
        th_shf3$id2 <- th_shf2$dc2[1]  ###id2 7桁の1意の番号　for "gen"
        th_shf3$dn2 <- th_shf3$dng
        th_shf3$i_1 <- ""
        th_shf3$n_1 <- "" 
        th_shf3$i_2 <- th_shf2$dc2[1]  ###id2 7桁の1意の番号　for "gen"
        th_shf3$n_2 <- th_shf3$dng  
        th_shf3$dp2 <- "" 

        #######generic率
        gen_num <- which(th_shf2$gnr == "1")
        th_shf3$gun <-  sum(as.numeric(th_shf2$sum[gen_num]), na.rm = T )
        gum1 <- round((th_shf3$gun/ sum(as.numeric(th_shf2$sum), na.rm = T))*100,　2)
        if(is.na(gum1)){
          th_shf3$gum <- ""
        }else{
          th_shf3$gum <-  format(gum1, nsmall=2)
        }
        #######売上のgeneric
        th_shf3$sgy <- sum(as.numeric(th_shf2$sum[gen_num])*as.numeric(th_shf2$dp2[gen_num]), na.rm = T )
        ########## 売上の先発品
        th_shf3$sgn <- th_shf3$sls - th_shf3$sgy
        ###################
        #gen_per1 <- unlist(apply(th_shf2[, gen_colnum1], 2, function(x) {
        # y2 <- round((sum(as.numeric(x[gen_num]), na.rm = T )/ sum(as.numeric(x), na.rm = T))*100,　2)
        # if(is.na(y2)){return("")}else{return(format(y2, nsmall=2))}
        # }))
        #names(gen_per1) <- gen_colnum2
        ###############
        shf2_sum <- rbind(shf2_sum, th_shf3)
      }#####################for i
      #shf_master3$dng[which(shf_master3$dcm == th_dcm1)]
      #ipp1
      #th_dcm1
      #names(th_dcm1_na_ls) <- th_dcm1_na
      ##################
      shf2$ei2 <- "ind"
      shf2_sum$ei2 <- "gen"
      ###########KEGG INTEGRATION, dng = 一般名, dnm =　商品名
      shf2$kid <- shf2$kkn <- shf2$ksk <- shf2_sum$kid <- shf2_sum$kkn <- shf2_sum$ksk <- ""
      kegg_knm <- lapply(kegg_df$knm, function(x){return( unlist(lapply(unlist(strsplit(x, ", ")),function(x){return(stri_trans_general(x, "halfwidth-fullwidth"))} )) )})
      no_match <- c()
      for(i in 1:nrow(shf2_sum)){
        #i <- 783
        #i <- 1830
        #i <- 493
        t_shf2_sum <- shf2_sum[i, ]
        t_row <- which(unlist(lapply(kegg_knm, function(x){return(t_shf2_sum$dng %in% x )})))
        # t_row <- grep(t_shf2_sum$dng, kegg_df$knz, fixed = T)
        #t_row <- which(kegg_df$knz == t_shf2_sum$dng)
        if(length(t_row)== 0){ t_row <- which(unlist(lapply(kegg_knm, function(x){return(gsub("エキス", "", t_shf2_sum$dng) %in% x )}))) }  
        if(length(t_row)== 0){ t_row <- which(unlist(lapply(kegg_knm, function(x){return(gsub("　", "", t_shf2_sum$dng) %in% x )}))) } 
        if(length(t_row)== 0){ t_row <- which(unlist(lapply(kegg_knm, function(x){return(gsub("配合剤", "", t_shf2_sum$dng) %in% x )}))) } 
        if(length(t_row)== 0){ t_row <- which(unlist(lapply(kegg_knm, function(x){return(gsub("塩酸塩", "", t_shf2_sum$dng) %in% x )}))) } 
        if(length(t_row) > 0){t_row <- t_row[1]}
        if(length(t_row)== 0){
          no_match <- c(no_match, t_shf2_sum$dng)
        }else{
          shf2_sum$kid[i] <- kegg_df$kid[t_row]; shf2_sum$kkn[i] <- kegg_df$kkn[t_row];shf2_sum$ksk[i] <- kegg_df$ksk[t_row];
          shf2_id <- which(shf2$dc2 == t_shf2_sum$dc2)
          shf2$kid[shf2_id] <- kegg_df$kid[t_row]; shf2$kkn[shf2_id] <- kegg_df$kkn[t_row];shf2$ksk[shf2_id] <- kegg_df$ksk[t_row];
        }
      }
      #no_match; length(no_match)
      #unlist(lapply(1:length(match_list), function(x){if(length(match_list[[x]])==2){return(x)}}))
    #     keguid kegkbn kegcl2                             kegnam kegurl    kegid2
    #152 612_gai    gai    yak 主としてグラム陰性菌に作用するもの    612 622213301 6123700
      ###########################
      shf3 <- rbind(shf2, shf2_sum)

      #################
      shf3$shd <- th_sho2_name1
      ####処方数の院外、院内、入院ごとの数
      shf3[, c(names(sho2))] <- 0
      shf3[, which(colnames(shf3) == th_sho2_name1)] <- shf3$sum
      ####売上の院外、院内、入院ごとの数
      shf3[, sales_name] <- 0
      th_sales_name <- sales_name[which(names(sales_name) == th_sho2_name1)]
      shf3[, which(colnames(shf3) == th_sales_name)] <- shf3$sls
      ##########  
      shf3[, generic_col1] <- 0 
      shf3[, which(colnames(shf3) == generic_col1[which(names(generic_col1) == th_sho2_name1)])] <- shf3$gun
      #########add eid to kbn_name0
      shf3$eie <- shf3$eid
      for(i in 1:length(kbn_name0)){
        th_kbn1 <- kbn_name0[i]
        shf3$eid[which(shf3$kbn == th_kbn1)] <- unlist(lapply(shf3$eie[which(shf3$kbn == th_kbn1)], function(x){return(paste0(x, "_", th_kbn1))} ))
      }
      hts1 <- append(hts1, list(shf3))
    }   #################for h
    #####################
    names(hts1) <- tmlr
    gts0 <- append(gts0, list(hts1))
  ##########  
  }####for g
  #x <- gts1$out$`2022`
  #x[which(x$id2 == "6123401_gai"), ]

  ###################
  ###########merge gts sum
  hts1_sum <- NULL
  for(g in 1:length(tmlr)){
    #g <- 1
    #g <- 6
    th_tmlr <- tmlr[g]
      print(th_tmlr)
    gsum1 <- data.frame(NULL)
    ############################for h
    for(h in 1:length(gts0)){
      th_sho2 <- names(gts0)[h]
      gsum1 <- rbind(gsum1, gts0[[h]][[as.character(th_tmlr)]])
    }############################for h
    ##################################
    id2_all <- unique(gsum1$id2)
    #############################for h
    if2_colnum1 <- NA
    gsum_result <- data.frame(NULL)
    for(h in 1:length(id2_all)){
        if(h %% 1000 == 0){print(h)}
      #h <- 1
      #h <- 4871
      #h <- 6074
      th_id2 <- id2_all[h]
      th_if1 <- subset(gsum1, gsum1$id2 == th_id2)
      #if(length(unique(nchar(th_if1$dsd))) > 1 ) break
      #}

      if(is.na(if2_colnum1[1])){
        if2_colnum1 <- unique(c("sum", 
          colnames(th_if1)[which(grepl("歳", colnames(th_if1)) | (colnames(th_if1) %in% td_df1$td_name ) )],
          "ps1", "fsm", "msm", "ps2", "out", "inn", "adm", "gun", "gut", "gnn", "gdm", "sls", "slo", "sli", "sla", "sgy", "sgn"))
      }
      th_if1_tmp <- th_if1[1, ]
      ###collapse sum
      dsd3 <- unique(unlist(lapply(th_if1$dsd, function(x) { return(unlist(strsplit(x, ", "))) })))
      dsm3 <- unique(unlist(lapply(th_if1$dsm, function(x) { return(unlist(strsplit(x, ", "))) })))
      # if(length(dsd3) != length(dsm3)) break
      #}
      th_if1_tmp$dsd <- paste(dsd3, collapse= ", ")
      th_if1_tmp$dsm <- paste(dsm3, collapse= ", ")
      ###########sum, shd
      th_if1_tmp[, if2_colnum1] <- as.vector(apply(th_if1[, if2_colnum1], 2, function(x) {sum(as.numeric(x), na.rm = T)}))
      th_if1_tmp$shd <- sho4_name0[4]
      ##########generic
      gum2 <- round((th_if1_tmp$gun/ th_if1_tmp$sum)*100,　2)
      if(is.na(gum2)){
        th_if1_tmp$gum <- ""
      }else{
        th_if1_tmp$gum <-  format(gum2, nsmall=2)
      }
      ###########################
      gsum_result <- rbind(gsum_result, th_if1_tmp)
    }############################for h
    #################################
    hts1_sum <- append(hts1_sum, list(gsum_result))
  }########for g
  ###################
  names(hts1_sum) <- tmlr
  gts1 <- append(gts0, list(hts1_sum))
  #x <- gts1[[4]]$`2022`
  #x[which(x$id2 == "6123401_gai"), ]
  names(gts1) <- sho4_name0
  save (gts1, file = gts1_file)
}else{
  load(gts1_file)
}##########################

##########################KEGG INTEGRATION
kegg_gts1 <- gts1[[length(gts1)]]
kegg_gts1_lat <- kegg_gts1[[length(kegg_gts1)]]

library(digest)
kegg_ueid_d2 <- data.frame(NULL)
for(f in 1:length(kbn_name0)){
  #f <- 1
  t_kbn_name0 <- kbn_name0[f]
  kegg_gts1_latest <- subset(kegg_gts1_lat, kegg_gts1_lat$kbn == t_kbn_name0)
  kkn_ls_all <- lapply(kegg_gts1_latest$kkn, function(x){ if(x != ""){return(unlist(strsplit(x, ", ")))}else{return(NA)} } ) 
  ksk_ls_all <- lapply(kegg_gts1_latest$ksk, function(x){ if(x != ""){return(unlist(strsplit(x, ", ")))}else{return(NA)} } )
  kkn_ls <- as.vector(na.omit(unique(unlist(kkn_ls_all ))))
  ksk_ls <- as.vector(na.omit(unique(unlist(ksk_ls_all ))))

  kegg_ls <- list(kkn_ls, ksk_ls)
  if(length(kkn_ls) == 0){print(paste0("kkn_ls length = 0 ", t_kbn_name0))}
  if(length(ksk_ls) == 0){print(paste0("ksk_ls length = 0 ", t_kbn_name0))}
  names(kegg_ls) <- c("kkn", "ksk")
  kegg_ls_all <- list(kkn_ls_all, ksk_ls_all)
  for(g in 1:length(kegg_ls)){
    t_kegg_ls <- kegg_ls[[g]]
    t_kegg_name <- names(kegg_ls)[g]
      for(h in 1:length(t_kegg_ls)){
        t_kegg_id <- t_kegg_ls[h]
        #t_kegg_url <- gsub("/", "_", URLencode(t_kegg_id))
        t_kegg_url <- digest(t_kegg_id, algo = "md5", serialize = FALSE)
        t_id2_row <- which(unlist(lapply(kegg_ls_all[[g]], function(x){if(t_kegg_id %in% x){return(TRUE)}else{return(FALSE)}})))
        if(length(t_id2_row) == 0){print(paste0("t_id2_row length = 0, t_kegg_id = ", t_kegg_id, " kbn = ", t_kbn_name0))}
        if(length(t_id2_row) == 0) next
        t_id2 <- kegg_gts1_latest$id2[t_id2_row]
        kegg_ueid_d0 <- data.frame(keguid = paste0(t_kegg_url, "_", t_kbn_name0) , kegkbn = t_kbn_name0, kegcl2 = t_kegg_name, kegnam = t_kegg_id, kegurl = t_kegg_url, kegid2= paste(t_id2, collapse=", "))
        kegg_ueid_d2 <- rbind(kegg_ueid_d2, kegg_ueid_d0)
      }
  }
}
####Add ueid
yakk_ueid <- unique(kegg_gts1_lat$eid)
yakk_ueid_ref <- unique(kegg_gts1_lat[, c("e3d", "enm")])
yakk_ueid_df <- data.frame(NULL)
for(g in 1:length(yakk_ueid)){
  #g <- 1
  t_yakk_ueid <- yakk_ueid[g]
  yakks <- unlist(strsplit(t_yakk_ueid, "_"))
  yakk_df <- subset(kegg_gts1_lat, kegg_gts1_lat$eid == t_yakk_ueid)
  yakk_df2 <- subset(kegg_gts1_lat, grepl(t_yakk_ueid, kegg_gts1_lat$e3d))
  ###ここでe2dにもあるやつを含める
  #yakk_ueid_d0 <- data.frame(keguid = t_yakk_ueid, kegkbn = yakks[2], kegcl2 = "yak", kegnam = yakk_df$enm[1], kegurl = yakks[1], kegid2 = paste(yakk_df$id2, collapse=", "))
  yakk_ueid_d0 <- data.frame(keguid = t_yakk_ueid, kegkbn = yakks[2], kegcl2 = "yak", kegnam = yakk_df$enm[1], kegurl = yakks[1], kegid2 = paste(yakk_df2$id2, collapse=", "))
  yakk_ueid_df <- rbind(yakk_ueid_df, yakk_ueid_d0)
}

kegg_ueid_df <- rbind(yakk_ueid_df, kegg_ueid_d2)
##########################################
##############for g
#for(g in 1:length(gts1)){
  for(g in length(gts1)){   ##only sum
  #g <- 1
  #g <- 2
  #g <- 4
  th_gts1 <- gts1[[g]]
  th_gts_name <- names(gts1)[g]
    print(th_gts_name)
  #ueid <- unique(th_gts1[[names(th_gts1)[length(th_gts1)]]]$eid)
  ueid <- kegg_ueid_df$keguid
  ############
  #######for h
  for(h in 1:length(ueid)){
    #h <- 1
    #h <- 21
    #h <- 106
    #h <- 328
    #h <- 285
    #h <- 152 #error
    #     keguid kegkbn kegcl2                             kegnam kegurl    kegid2
    #152 612_gai    gai    yak 主としてグラム陰性菌に作用するもの    612 622213301 6123700
    th_ueid <- ueid[h]  ###th_ueidはlatest yearのみ。
    t_kegg_ueid_df <- kegg_ueid_df[h, ]
    t_kegg_id2 <- unlist(strsplit(t_kegg_ueid_df$kegid2, ", "))
      print(as.character(th_ueid))
    ########
    for(i in 1:length(cls1)){
      #i <- 1
      #i <- 2
      th_cls1 <- cls1[i]

      vmx = max( unlist(lapply(tmlr, function(x){
          y1 <- th_gts1[[as.character(x)]]
          y2 <- subset(y1, (y1$id2 %in% t_kegg_id2 & y1$ei2 == th_cls1)) 
          return( as.numeric(y2$sum) )
        })) , na.rm = T)
      vmn = min( unlist(lapply(tmlr, function(x){
          y1 <- th_gts1[[as.character(x)]]
          y2 <- subset(y1, (y1$id2 %in% t_kegg_id2 & y1$ei2 == th_cls1)) 
          return( as.numeric(y2$sum) )
        })) , na.rm = T)

      int_ls2 <- NULL
      #############th
      for(j in 1:length(tmlr)){
        #j <- 6
        #j <- 1
        #j <- 3
        #j <- 2
        th_time2 <- tmlr[j]
        th_shf4 <- th_gts1[[as.character(th_time2)]]  
        th_shf5 <- subset(th_shf4, th_shf4$id2 %in% t_kegg_id2)
        th_enm <- t_kegg_ueid_df$kegnam
        th_kbn <- t_kegg_ueid_df$kegkbn
        th_kbn_name <- names(kbn_name0)[which(kbn_name0 == th_kbn)]
        th_ueid_name <- t_kegg_ueid_df$kegcl2
        th_shf6 <- subset(th_shf5, th_shf5$ei2 == th_cls1)
          #print(dim(th_shf6))
          #}
        th_shf6[, c("rnk", "rnd", "rif", "sif", "sro", "arp")] <- NA
        th_shf6$rnk <- round(rank(-as.numeric(unlist(as.numeric(th_shf6$sum)), ties.method = "min")))
        th_shf6$arp <- round(( (as.numeric(th_shf6$sum) - vmn)/(vmx - vmn)*100), digits=2) 
        th_shf6$arp[which(is.na(th_shf6$arp))] <- 0
        th_shf6$gn2 <- ""; th_shf6$gn2[which(th_shf6$gnr == "1")] <- "◯"
        ###
        if(j > 1){
          th_time2_pre <- tmlr[j-1]
          th_shf4_pre <- th_gts1[[as.character(th_time2_pre)]]
          #th_shf5_pre <- subset(th_shf4_pre, th_shf4_pre$eid == th_ueid)
          th_shf5_pre <- subset(th_shf4_pre, th_shf4_pre$id2 %in% t_kegg_id2)
          th_shf6_pre <- subset(th_shf5_pre, th_shf5_pre$ei2 == th_cls1)
          th_shf6_pre$rnk <- round(rank(-as.numeric(unlist(as.numeric(th_shf6_pre$sum)), ties.method = "min")))
          #799 他に分類されない治療を主目的としない医薬品 621203801 ボルヒール組織接着用 inn
          ####
          last_dif <- as.numeric(th_shf6$sum) - as.numeric(th_shf6_pre$sum)
          last_ran <- (as.numeric(th_shf6$rnk) - as.numeric(th_shf6_pre$rnk) )*-1
          if(!all(is.na(last_dif))){
                    th_shf6$sif <- as.character(round(last_dif))
                    th_shf6$sro <- round(((last_dif)/as.numeric(th_shf6_pre$sum)) * 100, digits = 2)
                    th_shf6$sro <- unlist(lapply(th_shf6$sro, function(x) {
                      if(is.na(x) | x == Inf){
                        return("")
                      }else{
                        return(format(x, nsmall=2))
                      }
                      }))
                    th_shf6$rif <- as.character(last_ran)
                 }
        }
        ########### make ssg_list
        ssg_ls1 <- NULL
        th_shf6$lcr <- palette[1:nrow(th_shf6)]
        ##palette by dng is lc2
        unique_dng <- unique(th_shf6$dng)
        names(unique_dng) <- 1:length(unique_dng)
        index_palette_dng <- as.numeric(unlist(lapply(th_shf6$dng, function(x) { return(names(unique_dng)[which(unique_dng  == x)] ) } )))
        th_shf6$lc2 <- palette[index_palette_dng]
        th_shf6_sort <- th_shf6[order(as.numeric(th_shf6$rnk)), ]
        th_shf6_sort$sum <- round(as.numeric(th_shf6_sort$sum))
        th_shf6_sort$dp2[which(th_shf6_sort$dp2 == 'NA')] <- ''
        th_shf6_sort$sro[which(is.na(th_shf6_sort$sro))] <- ''
        # unique_th_shf6_sort_e3d <- unique(th_shf6_sort$e3d)
        # if(length(unique_th_shf6_sort_e3d) > 1){print( paste("th_shf6_sort longer than 1 ", unique_th_shf6_sort_e3d) )}
        ########for k
        for(k in 1:nrow(th_shf6_sort)){
          th_sort1 <- th_shf6_sort[k, ]
          if(th_cls1 == "ind"){
            ssg_ls0 <- list(
              rnk = th_sort1$rnk,
              dnm = list(th_sort1$dnm, th_sort1$did),
              sum = list(th_sort1$sum, th_sort1$arp, th_sort1$lc2),
              dpf = list(th_sort1$sro, plusminus(as.numeric(th_sort1$sro)), plusminus_pre(as.numeric(th_sort1$sro)) ),
              dp2 = th_sort1$dp2,
              sls = th_sort1$sls,
              gn2 = list(th_sort1$gn2),
              dng = list(th_sort1$dng, th_sort1$dc2)
              )
          }else{
            ssg_ls0 <- list(
              rnk = th_sort1$rnk,
              dnm = list(th_sort1$dng, th_sort1$dc2),
              sum = list(th_sort1$sum, th_sort1$arp, th_sort1$lc2),
              dpf = list(th_sort1$sro, plusminus(as.numeric(th_sort1$sro)), plusminus_pre(as.numeric(th_sort1$sro)) ),
              sls = th_sort1$sls, 
              gum = th_sort1$gum
              )
          }
          ssg_ls1 <- append(ssg_ls1, list(ssg_ls0))           
        }#######for k
      #############
        if(th_cls1 == "ind"){
          ssg_ls11    <-  list(columns =  list(
                          list(Header = "順位", accessor = "rnk"),
                          list(Header = "商品名", accessor = "dnm"),
                          list(Header = "処方数", accessor = "sum"),
                          list(Header = "前年比", accessor = "dpf"),
                          list(Header = "薬価", accessor = "dp2"),
                          list(Header = "売上", accessor = "sls"),
                          list(Header = "後発", accessor = "gn2"),
                          list(Header = "一般名", accessor = "dng")
                          ), 
                    data = ssg_ls1)
        }else{
          ssg_ls11    <-  list(columns =  list(
                          list(Header = "順位", accessor = "rnk"),
                          list(Header = "一般名", accessor = "dnm"),
                          list(Header = "処方数", accessor = "sum"),
                          list(Header = "前年比", accessor = "dpf"),
                          list(Header = "売上", accessor = "sls"),
                          list(Header = "後発率", accessor = "gum")

                          ), 
                    data = ssg_ls1)
        }
        int_ls2 <- append(int_ls2, list(ssg_ls11))
      } ####for j
      ############
      names(int_ls2) <- tmlr
      ssg_ls2 <- ssg_ls11
      #names(ssg_ls2) <- th_time2
      url1 <- paste0(th_gts_name, "_", th_ueid)
      if(nrow(th_shf6_sort) >= 3){
        top3 <- c(1:3) 
      }else{
        top3 <- c(1:nrow(th_shf6_sort))
      }
      if(length(top3) > 1){
        rre1 <- th_shf6_sort$dn2[top3]
        ral1 <- th_shf6_sort$sum[top3]
        rnk1 <- th_shf6_sort$rnk[top3]
        rpr1 <- th_shf6_sort$sro[top3]
        rrc1 <- unlist(lapply(th_shf6_sort$sro[top3], plusminus))
        ran1 <- th_shf6_sort$rif[top3]
      }else{
        rre1 <- list(th_shf6_sort$dn2[top3])
        ral1 <- list(th_shf6_sort$sum[top3])
        rnk1 <- list(th_shf6_sort$rnk[top3])
        rpr1 <- list(th_shf6_sort$sro[top3])
        rrc1 <- list(unlist(lapply(th_shf6_sort$sro[top3], plusminus)))
        ran1 <- list(th_shf6_sort$rif[top3])        
      }
      if(th_cls1 == "ind"){
        def_ls1 <- list(enm  = th_enm,  
                eid  = th_ueid, 
                e2n  = names(th_cls1),
                e2d  = as.character(th_cls1),
                shn  = as.character(sho4_name1[which(names(sho4_name1) == th_gts_name)]),     
                shd  = th_gts_name,   
                url  = url1,
                tmn  = tmlr[1],   
                tmx  = tmlr[length(tmlr)], 
                tml  = tmlr,    
                vmx = vmx, 
                vmn = vmn,
                rre = rre1,
                ral = ral1,
                rnk = rnk1,
                rpr = rpr1,
                rrc = rrc1,
                ran = ran1,
                kbn = th_kbn,
                kbd = th_kbn_name,
                unt = th_sort1$unt,
                keg = th_ueid_name
        )
      }else{
        #th_uei2 <- unlist(strsplit(th_shf6_sort$e3d, ", ")) 
        # th_uei2 <- unique(unlist(lapply(th_shf6_sort$e3d, function(x) { y1 <- unlist(strsplit(x, ", "))})))
        # th_enm2 <- subset(yakk_ueid_ref, yakk_ueid_ref$e3d %in% th_uei2 )$enm
        # if(length(th_uei2) == 1){
        #   th_uei2 <- list(th_uei2)
        #   th_enm2 <- list(th_enm2)
        # }
        def_ls1 <- list(enm  = th_enm,  
                eid  = th_ueid, 
                e2n  = names(th_cls1),
                e2d  = as.character(th_cls1),
                shn  = as.character(sho4_name1[which(names(sho4_name1) == th_gts_name)]),     
                shd  = th_gts_name,   
                url  = url1,
                tmn  = tmlr[1],   
                tmx  = tmlr[length(tmlr)], 
                tml  = tmlr,    
                vmx = vmx, 
                vmn = vmn,
                rre = rre1,
                ral = ral1,
                rnk = rnk1,
                rpr = rpr1,
                rrc = rrc1,
                ran = ran1,
                kbn = th_kbn,
                kbd = th_kbn_name,
                unt = th_sort1$unt,
                keg = th_ueid_name  
                )
      }
      int_ls3 <- list(def = def_ls1, tab = int_ls2)
      ssg_ls3 <- list(def = def_ls1, tab = ssg_ls2)

      ##############################################
      int_json2 <- toJSON(int_ls3, auto_unbox = TRUE, pretty= FALSE )
        int_file2 <- paste0(sho_exp_dir, url1, "_", th_cls1, '_int.json')
        write(int_json2, int_file2) ###latest integrated data

        ssg_json2 <- toJSON(ssg_ls3, auto_unbox = TRUE, pretty= FALSE )
        ssg_file2 <- paste0(sho_exp_dir, url1, "_", th_cls1, '_ssg.json')
        write2(ssg_json2, ssg_file2) 
    } ######for i
  #################
  }###########for h
#####################
}###############for g


##########ndb prescription [prescription].js
############################################
########for g
#for(g in 1:length(gts1)){
for(g in length(gts1)){
  #g <- 4
  th_gts_name <- names(gts1)[g]
  th_sho4 <- sho4_name1[which(names(sho4_name1) == th_gts_name)]
  th_gts1 <- gts1[[g]]
  th_gts1_tmp <- th_gts1[[as.character(tmlr[length(tmlr)])]]
  id2_all <- unique(th_gts1_tmp$id2)
    print(th_gts_name)
  ###########
  #####for h
  for(h in 1:length(id2_all)){
    #h <- 4871
    #h <- 5
    #h <- 4378
    #h <- 6074
    #h <- 1178
    #h <- 13124
     if(h %% 1000 == 0){print(h)}
    ils1 <- NULL
    pls1 <- NULL
    max_pro2 <- c()
    max_pop11s <- c()
    min_pop11s <- c()
    #######did1, dsd1
    prs1_cur0 <- th_gts1[[as.character(tmlr[length(tmlr)])]]
    prs1_cur1 <- subset(prs1_cur0, prs1_cur0$id2 == id2_all[h])
    dsm1 <- unlist(strsplit(prs1_cur1$dsm, ", "))
    dsd1 <- unlist(strsplit(prs1_cur1$dsd, ", "))
    if(length(dsm1) == 1){dsm1 <- list(dsm1)}
    if(length(dsd1) == 1){dsd1 <- list(dsd1)}
    ###################
    for(i in 1:length(tmlr)){
      ############################
      #################sex and age
      ############################
      #i <- 1
      #i <- 6
      #i <- 2
      yrs <- tmlr[i]  
      th_hts1 <- th_gts1[[as.character(yrs)]]
      th_id2 <- id2_all[h]
      prs1 <- subset(th_hts1, th_hts1$id2 == th_id2)
      col_prs1 <- colnames(prs1)
      col_yrs <- col_prs1[which(grepl("歳", col_prs1))]
      agelabels <- unique(unlist(lapply(col_yrs, function(x){
          y1 <- unlist(strsplit(x, "_"))[2]
          return(y1)
        })))
      #####total_pop1
      total_pop1 <- round(as.numeric(prs1$sum))
      total_pop1_format <- formatt(total_pop1)
      #####total_pop1_sex
      total_pop1_sex <- sum(as.numeric(prs1[, col_yrs]), na.rm = T)
      total_pop1_sex_format <- formatt(total_pop1_sex)
      max_pop1 <- max(as.numeric(prs1[, col_yrs]), na.rm = TRUE)
          max_pro0 <- round((max_pop1/total_pop1_sex)*100)
          max_pro1 <- ((((max_pro0+1) %/% 2) ) * 2) + 2
          max_pro2 <- c(max_pro2, max_pro1)
          prs1[1, which(is.na(prs1[1, ]) & colnames(prs1) %in% col_yrs )] <- 0
          fv_col <- which(grepl("女", colnames(prs1)))
          mv_col <- which(grepl("男", colnames(prs1)))
          fv0s <- round(as.numeric(prs1[, fv_col]))
          mv0s <- round(as.numeric(prs1[, mv_col]))
            if(total_pop1_sex > 0){
              fv1s <- round(100*as.numeric(prs1[, fv_col])/total_pop1_sex, 1)*-1
              mv1s <- round(100*as.numeric(prs1[, mv_col])/total_pop1_sex, 1)
            }else{
              fv1s <- rep('', length(fv_col))
              mv1s <- rep('', length(mv_col)) 
            }
          label1s <- unlist(lapply(agelabels, function(x) { return(gsub_all(x, gsub0))}))
          prs1$gun <- round(prs1$gun)
          lls3 <- NULL
      for(j in length(agelabels):1){
        th_age <- agelabels[j]    
              lls2 <- list(l = label1s[j], m = mv0s[j], n = mv1s[j], f = fv0s[j], g = fv1s[j])
              lls3 <- append(lls3, list(lls2))
      }
      #######
      lls1 <- list(yrs = yrs, val = list( pp = total_pop1, pf = total_pop1_format, 
                        sp = total_pop1_sex, sf = total_pop1_sex_format,
                        ms = prs1$msm, fs = prs1$fsm, dp = prs1$dp2,
                        ou = prs1$out, nn = prs1$inn, ad = prs1$adm, 
                        gy = prs1$gun, gn = (prs1$sum - prs1$gun),
                        dt = lls3, sl = prs1$sls,
                        so = prs1$slo, si = prs1$sli, sa = prs1$sla,
                        sn = prs1$sgn, sy = prs1$sgy
                        )
                         )
      ils1 <- append(list(lls1), ils1)

      ####################################
      ##########prefecture
      ####################################
      col_prs2 <- colnames(prs1)
      td_col1 <- td_df1$td_name[2:nrow(td_df1)]
      col_pre <- col_prs2[which(col_prs2 %in% td_col1)]
      #########total_pop1_pre
      total_pop1_pre <- sum(as.numeric(prs1[, col_pre]), na.rm = T)
      total_pop1_pre_format <- formatt(total_pop1_pre)
      td_df2 <- td_df1[unlist(lapply(col_pre, function(x){
          return(which(td_df1$td_name == x))
        })) , ]
      max_pop11 <- max(as.numeric(prs1[, col_pre]), na.rm = TRUE)
      min_pop11 <- min(as.numeric(prs1[, col_pre]), na.rm = TRUE)
      max_pop11s <- c(max_pop11s, max_pop11)
      min_pop11s <- c(min_pop11s, min_pop11)
      prs1[1, which(is.na(prs1[1, ]) & colnames(prs1) %in% col_pre )] <- 0
      mv00s <- round(as.numeric(prs1[, col_pre]))
        if(total_pop1_pre > 0){
          mv01s <- round(100*as.numeric(prs1[, col_pre])/total_pop1_pre, 1)
        }else{
          mv01s <- rep('', length(col_pre))
        }
      pls3 <- NULL
      for(j in 1:length(col_pre)){
        th_col_pre <- col_pre[j]
        th_td_df2 <- td_df2[j, ]
        pls2 <- list(l = th_td_df2$td_sq, m = mv00s[j], n = mv01s[j] )
        pls3 <- append(pls3, list(pls2))
      }
      ###############################
      #################if general, return list of share individual drugs
      share1 <- list(NULL)
      if(prs1$ei2 == 'gen'){
        share_df1 <- th_hts1[unlist(lapply(dsd1, function(x){ return(which(th_hts1$i_1 == x)) })),]
        if(nrow(share_df1) > 1){
          share1 <- round(as.numeric(share_df1$sum))
        }else{
          share1 <- round(as.numeric(list(share_df1$sum)))
        }
      }
      ###############################
      pls11 <- list(yrs = yrs, val = list(pp = total_pop1, pf = total_pop1_format, rp = total_pop1_pre, rf = total_pop1_pre_format, dt = pls3, sh = share1))
      pls1 <- append(list(pls11), pls1)
    }####for i
    ##############
    if(prs1$ei2 == "gen"){
      prs1$dp2 <- ""
      prs1$gnr <- ""
      prs1$dcl <- ""
      prs1$did <- ""
    }
    ##############prefecture definition json
    prefecture_list1 <- NULL
    for(i in 2:nrow(td_df1)){
      th_td_df1 <- td_df1[i,]
      prefecture_list0 <- NULL
      for(j in 1:ncol(th_td_df1)){
        prefecture_list0 <- append(prefecture_list0,  list(as.character(th_td_df1[, j])))
      }
      names(prefecture_list0) <- colnames(th_td_df1)
      prefecture_list1 <- append(prefecture_list1, list(prefecture_list0))
    }
    names(prefecture_list1) <- td_df1$td_sq[2:nrow(td_df1)]
    #toJSON(prefecture_list1, auto_unbox = TRUE, pretty= TRUE )
    t_ksk0 <- unlist(strsplit(prs1$ksk, ", ")); t_kkn0 <- unlist(strsplit(prs1$kkn, ", "))
    t_ksk <- vector_to_list(t_ksk0); t_kkn <- vector_to_list(t_kkn0)
    t_ksk_df <- kegg_ueid_df[which((kegg_ueid_df$kegnam %in% t_ksk0) & kegg_ueid_df$kegkbn ==prs1$kbn ), ]
    t_ksk_id <- vector_to_list(t_ksk_df$kegurl[match(t_ksk0, t_ksk_df$kegnam)])
    t_kkn_df <- kegg_ueid_df[which((kegg_ueid_df$kegnam %in% t_kkn0) & kegg_ueid_df$kegkbn ==prs1$kbn ), ]
    t_kkn_id <- vector_to_list(t_kkn_df$kegurl[match(t_kkn0, t_kkn_df$kegnam)])
    #t_ksk_id0 <- kegg_ueid_df$kegurl[which((kegg_ueid_df$kegnam %in% t_ksk0) & kegg_ueid_df$kegkbn ==prs1$kbn )]
    #t_kkn_id0 <- kegg_ueid_df$kegurl[which((kegg_ueid_df$kegnam %in% t_kkn0) & kegg_ueid_df$kegkbn ==prs1$kbn )]
    #t_ksk_id <- vector_to_list(t_ksk_id0); t_kkn_id <- vector_to_list(t_kkn_id0)
    th_uei2 <- unique(unlist(lapply(prs1$e3d, function(x) { y1 <- unlist(strsplit(x, ", "))})))
    th_enm2 <- subset(yakk_ueid_ref, yakk_ueid_ref$e3d %in% th_uei2 )$enm
    if(length(th_uei2) == 1){
      th_uei2 <- list(th_uei2)
      th_enm2 <- list(th_enm2)
    }
    #######################################
    hls1 <- list(def = list(shd = th_gts_name, shn = th_sho4,  id2 = th_id2, dn2 = prs1$dn2, 
           eid = prs1$eid, enm = prs1$enm, 
           e2d = th_uei2, e2m = th_enm2,
           dp2 = prs1$dp2, gnr = prs1$gnr,
           unt = prs1$unt, did = prs1$did, dcl = prs1$dcl, 
           dc2 = prs1$dc2, dng = prs1$dng,
           i_1 = prs1$i_1, n_1 = prs1$n_1, i_2 = prs1$i_2, n_2 = prs1$n_2, 
           dsm = dsm1, dsd = dsd1, 
           kbn = prs1$kbn, 
           kbd = names(kbn_name0)[which(kbn_name0 == prs1$kbn)],
           ei2 = prs1$ei2, cls = names(cls1)[which(cls1 == prs1$ei2)],  
           ksk = t_ksk, ksd = t_ksk_id, kkn = t_kkn, kkd = t_kkn_id,
           mx = max(max_pro2, na.rm = T),
           mx1 = round(max(max_pop11s, na.rm= T)), mn1 = round(min(min_pop11s, na.rm= T)),
           sls = prs1$sls, slo = prs1$slo,  sli = prs1$sli,  sla = prs1$sla,
           sgy = prs1$sgy, sgn = prs1$sgn
           ),
           dat = ils1, 
           pre = pls1,
           ref = prefecture_list1)
    hls1_json <- toJSON(hls1, auto_unbox = TRUE, pretty= FALSE  )
      hls1_file <- paste0(pre_exp_dir, th_gts_name, "_", th_id2, '.json')
      write(hls1_json, hls1_file)
  }#####for h
  #######
}######for g
###########

###################
##########prescription_path.json sum only
#for(g in 1:length(gts1)){
for(g in length(gts1)){   ########### << only sum!!!
  #g <- 4
  th_gts_name <- names(gts1)[g]
  th_sho4 <- sho4_name1[which(names(sho4_name1) == th_gts_name)]
  th_gts1 <- gts1[[g]]
  #th_gts1_tmp <- th_gts1
  th_gts1_tmp0 <- th_gts1[[as.character(tmlr[length(tmlr)])]]
  th_gts1_tmp0$sum <- round(as.numeric(th_gts1_tmp0$sum))
  order1 <- unlist(lapply(unique(th_gts1_tmp0$eid), function(x) {
     y1 <- which(th_gts1_tmp0$eid == x)
     y2 <- rev(order(th_gts1_tmp0$sum[y1]))
     return(y1[y2])
    }))
  th_gts1_tmp0 <- th_gts1_tmp0[order1, ]
  th_gts1_tmp <- data.frame(NULL)
  for(h in 1:length(kbn_name0)){
    th_kbn1 <- kbn_name0[h]
    th_gts1_tmp <- rbind(th_gts1_tmp, subset(th_gts1_tmp0, th_gts1_tmp0$kbn == th_kbn1))
  }
  id2_all <- unique(th_gts1_tmp$id2)
  hps2 <- NULL
  ##########
  for(h in 1:nrow(th_gts1_tmp)){
    #h <- 5
    th_tmp <- th_gts1_tmp[h, ]
    th_eid <- th_tmp$eid
    th_id2 <- th_tmp$id2
    th_dn2 <- th_tmp$dn2
    hps1 <- list(params = list(eid = paste0(names(th_sho4), '_', th_tmp$eid), ei2 = th_tmp$ei2, id2 = paste0(names(th_sho4), '_', th_tmp$id2), dn2 = th_tmp$dn2) )
    hps2 <- append(hps2, list(hps1))
  }
  ##########
  # eid_df0 <- th_gts1_tmp[, c("eid", "enm", "sum")]
  # eid_df1 <- unique(th_gts1_tmp[, c("eid", "enm", "kbn")])
  eid_df1 <- kegg_ueid_df
  eps2 <- NULL
  for(h in 1:nrow(eid_df1)){
    th_eid_df1 <- eid_df1[h, ]
      if(th_eid_df1$kegkbn == 'gai'){
        th_enm1 <- paste0(th_eid_df1$kegnam, "（外用）")
      }else if(th_eid_df1$kegkbn == 'tyu'){
        th_enm1 <- paste0(th_eid_df1$kegnam, "（注射）")
      }else{
        th_enm1 <- paste0(th_eid_df1$kegnam, "（内服）")
      }
    eps1 <- list(params = list(eid = paste0(names(th_sho4), '_', th_eid_df1$kegurl, "_", th_eid_df1$kegkbn), enm = th_enm1, cl2 = th_eid_df1$kegcl2, kbn = th_eid_df1$kegkbn ))
    eps2 <- append(eps2, list(eps1))
  }

  sumls1 <- list(epath = eps2, ei2 =list(ind ="商品名", gen = "一般名"), sh4 = list(shd = names(th_sho4), shn = th_sho4), path = hps2 )

    sumls1_json <- toJSON(sumls1, auto_unbox = TRUE, pretty= FALSE  )
    sumls1_file <- paste0(pathndb_exp_dir, names(th_sho4), '_prescription_path.json')
    write(sumls1_json, sumls1_file)
} #######for g
print(pathndb_exp_dir)
###############

path_file <- paste0(pathndb_exp_dir, 'sum_prescription_path.json')
path1 <-  fromJSON(txt = path_file, simplifyVector = TRUE) 

################
