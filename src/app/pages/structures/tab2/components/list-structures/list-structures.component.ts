import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { filter, Subscription } from 'rxjs';
import { AlertController } from '@ionic/angular';
import { TranslateService } from '@ngx-translate/core';
import { Structure } from 'src/app/models/structure';
import { AlertService } from 'src/app/services/alert.service';
import { UserDataService } from 'src/app/services/user-data.service';

@Component({
  selector: 'app-list-structures',
  templateUrl: './list-structures.component.html',
  styleUrls: ['./list-structures.component.scss'],
  standalone: false
})
export class ListStructuresComponent implements OnInit, OnDestroy {

  public structures: Structure[];
  public structureSelected: Structure;
  public showForm: boolean;
  private userSubscription: Subscription;

  @Output() itemSelected = new EventEmitter<string>();

  constructor(
    private userData: UserDataService,
    private translateService: TranslateService,
    private alertService: AlertService,
  ) {
    this.showForm = false;
    this.structures = [];
    this.structureSelected = null;
  }

  ngOnInit() {
    // Carga las estructuras del usuario y las vuelve a cargar si cambia de usuario.
    this.userSubscription = this.userData.user$.pipe(filter(uid => !!uid)).subscribe(() => {
      this.showForm = false;
      this.structureSelected = null;
      this.getStructures();
    });
  }

  ngOnDestroy() {
    this.userSubscription?.unsubscribe();
  }

  onShowForm() {
    this.showForm = true;
    this.structureSelected = null;
  }

  onCloseForm() {
    this.showForm = false;
    this.getStructures();
  }

  getStructures() {
    Promise.all([
    this.alertService.withLoading(this.userData.getStructures())]).then(data => {
      this.structures = data[0];
    })

  }

  convertToMinutesAndSeconds(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${this.padZero(minutes)}:${this.padZero(seconds)}`;
  }

  padZero(value: number): string {
    return value < 10 ? `0${value}` : `${value}`;
  }

  updateStructure(item: Structure) {
    this.structureSelected = item;
    this.showForm = true;
  }

  async deleteStructureConfirm(item: Structure) {
    const self = this;
    this.alertService.alertConfirm(
      this.translateService.instant('label.confirm'),
      this.translateService.instant('label.confirm.message.structure'),
      () => {
        self.deleteStructure(item);
      }
    );
  }

  deleteStructure(item: Structure) {
    this.userData.deleteStructure(item.Id).then(() => {
      this.alertService.alertMessage(
        this.translateService.instant('label.success'),
        this.translateService.instant('label.success.message.remove.structure')
      );
      this.getStructures();
    }).catch(error => {
      this.alertService.alertMessage(
        this.translateService.instant('label.error'),
        this.translateService.instant('label.error.message.remove.structure')
      );
    });

  }

  selectItem(id: string) {
    this.itemSelected.emit(id);
  }


}
